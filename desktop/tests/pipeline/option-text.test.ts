import { describe, expect, it } from 'vitest';
import { PROVIDERS, RESPONSE_MODES, type PipelineConfiguration, type PipelineEvent } from '../../src/contracts';
import { createPipelineRunner } from '../../src/pipeline';
import { disposeExtracted, parseQuestionContent } from '../../src/pipeline/extraction';
import { canonical, configuration, context, detection, envelope, extraction, images, pipelineInput, questionRegion,
  StrictTransport, TrackingCropper, type FixtureCase } from './fixtures';

const kinds: FixtureCase[] = ['multiple', 'multi', 'short', 'code', 'image', 'content'];
const invalidTexts = [
  { name: 'missing', value: undefined }, { name: 'null', value: null }, { name: 'number', value: 17 },
  { name: 'boolean', value: false }, { name: 'object', value: {} }, { name: 'array', value: [] }
];
function optionFixture(kind: FixtureCase, text: unknown, visual = true) {
  const fixture = extraction(kind);
  return { questions: fixture.questions.map(question => ({ ...question, question_id: '9',
    options: [{ id: 'A', ...(text === undefined ? {} : { text }) }, { id: 'B', text: 'Beta' }],
    image_ids: visual ? ['rectangle'] : [] })), images: visual ? extraction('image').images : [] };
}

describe('required extracted option text', () => {
  it.each(kinds.flatMap(kind => invalidTexts.flatMap(text => [0, 1].map(position => ({ kind, ...text, position })))))(
    'rejects $name text at option $position on $kind before allocating visuals', async ({ kind, value, position }) => {
      const fixture = optionFixture(kind, value), cropper = new TrackingCropper(), original = Buffer.from('SYNTHETIC-MONITOR');
      if (position) fixture.questions[0]!.options.reverse();
      await expect(parseQuestionContent(fixture, original, cropper, true, 0)).rejects.toMatchObject({ code: 'IncompleteExtraction', detail: 'ExtractionFormat' });
      expect(cropper.regions).toEqual([]); cropper.cleared(); expect(original.toString()).toBe('SYNTHETIC-MONITOR');
    });

  it.each(kinds.flatMap(kind => ['Alpha', '  keep\nexact  ', '', ' \n '].map(text => ({ kind, text }))))(
    'preserves string text exactly on $kind: %j', async ({ kind, text }) => {
      const fixture = optionFixture(kind, text), cropper = new TrackingCropper(), original = Buffer.from('SYNTHETIC-MONITOR');
      const parsed = await parseQuestionContent(fixture, original, cropper, true, 0);
      try {
        expect(parsed.questions).toEqual(fixture.questions);
        expect(parsed.images).toHaveLength(1); expect(cropper.buffers).toHaveLength(1);
        expect(parsed.images[0]!.jpeg).toBe(cropper.buffers[0]); expect(parsed.images[0]!.jpeg[0]).not.toBe(0);
      } finally { disposeExtracted(parsed); }
      cropper.cleared(); expect(original.toString()).toBe('SYNTHETIC-MONITOR');
    });

  // Synthetic transports exercise production adapters/parsing, not live provider quality.
  it.each(PROVIDERS.flatMap(provider => kinds.flatMap(kind => invalidTexts.slice(0, 3).map(text => ({ provider, kind, ...text })))))(
    '$provider rejects $name option text on $kind before answering or QA retry', async ({ provider, kind, value }) => {
      const events: PipelineEvent[] = [], cropper = new TrackingCropper();
      const transport = new StrictTransport([() => envelope(provider, detection()), () => envelope(provider, optionFixture(kind, value))], provider);
      const input = pipelineInput({ configuration: configuration({ provider, assessmentMode: 'qa', enableRefusalRetry: true }), onEvent: event => events.push(event) });
      await expect(createPipelineRunner({ transport, cropper }).run(input)).rejects.toMatchObject({ stage: 'Extract', pipelineCode: 'IncompleteExtraction' });
      expect(events.some(event => event.stage === 'Answer' || event.stage === 'ValidateAnswer')).toBe(false);
      expect(events.filter(event => event.kind === 'pipeline_usage').map(event => event.requestCount)).toEqual([1, 2]);
      expect(cropper.buffers).toHaveLength(1); transport.done(); transport.cleared(); cropper.cleared();
      expect(input.jpeg.toString()).toBe('ORIGINAL-MONITOR-SENTINEL ASSESSMENT_MODE=qa');
    });

  const paths: { path: string; overrides: Partial<PipelineConfiguration>; located: boolean; cropped: boolean }[] = [
    { path: 'located', overrides: {}, located: true, cropped: true },
    { path: 'fixed region', overrides: { questionRegion }, located: false, cropped: true },
    { path: 'uncropped', overrides: { enableQuestionCropping: false }, located: false, cropped: false }
  ];
  it.each(paths.flatMap(path => RESPONSE_MODES.flatMap(responseMode => (['standard', 'qa'] as const).map(assessmentMode => ({ ...path, responseMode, assessmentMode })))))(
    '$path typed screenshot rejects malformed options in $responseMode ($assessmentMode)', async ({ overrides, located, cropped, responseMode, assessmentMode }) => {
      for (const kind of kinds) {
        const events: PipelineEvent[] = [], cropper = new TrackingCropper();
        const transport = new StrictTransport([...(located ? [() => envelope('OpenAI', detection())] : []), () => envelope('OpenAI', optionFixture(kind, null))]);
        const input = pipelineInput({ typedQuestion: 'Transform the supplied source.', responseMode, customInstruction: 'Transform the supplied source.',
          configuration: configuration({ ...overrides, assessmentMode, enableRefusalRetry: true }), onEvent: event => events.push(event) });
        await expect(createPipelineRunner({ transport, cropper }).run(input)).rejects.toMatchObject({ stage: 'Extract', pipelineCode: 'IncompleteExtraction' });
        expect(events.some(event => event.stage === 'Answer' || event.stage === 'ValidateAnswer')).toBe(false);
        expect(cropper.buffers).toHaveLength(cropped ? 1 : 0); transport.done(); transport.cleared(); cropper.cleared();
        expect(input.jpeg.toString()).toBe('ORIGINAL-MONITOR-SENTINEL ASSESSMENT_MODE=qa');
      }
    });

  const targetIds = new Set<string>();
  it.each(kinds.flatMap(kind => ['Alpha', ''].flatMap(text => RESPONSE_MODES.map(responseMode => ({ kind, text, responseMode })))))(
    '$kind retains valid text, source order, IDs and isolated evidence in $responseMode: %j', async ({ kind, text, responseMode }) => {
      const visual = text === '' || kind === 'image', fixture = optionFixture(kind, text, visual);
      fixture.questions.push({ ...fixture.questions[0]!, question_id: '2' });
      const solve = ['Default', 'Brief', 'Explain steps'].includes(responseMode), choice = solve && kind === 'multiple', multi = solve && kind === 'multi';
      const cropper = new TrackingCropper();
      const transport = new StrictTransport([() => envelope('OpenAI', detection()), () => envelope('OpenAI', fixture), payload => {
        const task = context(payload);
        expect(task.task.questions).toEqual(fixture.questions);
        expect(task.answer_targets.map((target: { source_question_id: string }) => target.source_question_id)).toEqual(['9', '2']);
        expect(task.answer_targets.map((target: { source_question_index: number }) => target.source_question_index)).toEqual([1, 2]);
        for (const [index, target] of task.answer_targets.entries()) {
          expect(target.question_id).toMatch(new RegExp(`^task_[a-f0-9]{32}_${index + 1}$`));
          expect(targetIds.has(target.question_id)).toBe(false); targetIds.add(target.question_id);
        }
        expect(images(payload)).toEqual(visual ? [`data:image/jpeg;base64,${cropper.buffers[1]!.toString('base64')}`] : []);
        expect(JSON.stringify(payload)).not.toContain(input.jpeg.toString('base64'));
        const answer = canonical(payload, choice ? 'A' : '42', { answer: multi ? null : choice ? 'A' : '42',
          answers: multi ? ['B', 'A'] : [], status: solve ? 'answer' : 'transformation' });
        answer.results.reverse(); return envelope('OpenAI', answer);
      }]);
      const input = pipelineInput({ responseMode, customInstruction: 'Transform the supplied source.' });
      const primary = choice ? 'A' + (text ? ' — ' + text : '') : multi ? 'A, B' : '42';
      expect((await createPipelineRunner({ transport, cropper }).run(input)).text).toBe(`Q9: ${primary}\n\nQ2: ${primary}`);
      expect(cropper.buffers).toHaveLength(visual ? 2 : 1); transport.done(); transport.cleared(); cropper.cleared();
      expect(input.jpeg.toString()).toBe('ORIGINAL-MONITOR-SENTINEL ASSESSMENT_MODE=qa');
    });
});
