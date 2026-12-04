## Design

Validate the type of each option's text as the parser reads the options array, before it checks options for choice tasks or creates visual crops. A type check preserves the string verbatim. The existing region and image-reference checks validate any required visual. An invalid option uses the existing incomplete-extraction error, and the existing cleanup clears the owned question crop. Thorough stops at that error. Direct and text-only requests bypass extraction.

Run the regression through the production pipeline with synthetic model replies. Check stage, request counts, owned buffers, source order and canonical answers. Keep the lab fidelity fixture schema-valid so it still tests well-formed but incorrect extraction.
