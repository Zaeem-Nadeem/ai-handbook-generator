/**
 * Build a dynamic outline prompt based on full document context.
 * Use this BEFORE generating sections when outline is not provided.
 */
export const buildOutlinePrompt = (fullDocumentContext) => {
  return `
You are generating a structured handbook outline based ONLY on the source material below.

-------------------------------------
SOURCE MATERIAL
-------------------------------------
${fullDocumentContext}

-------------------------------------
INSTRUCTIONS
-------------------------------------

1. Identify major themes and logical groupings from the document.
2. Generate 14–20 professional chapter titles (we need enough chapters so the handbook reaches 20,000+ words).
3. Titles must strictly reflect the source material.
4. Do NOT invent topics not present in the document.
5. Keep titles concise and documentation-style.
6. Return output as a numbered markdown list (e.g. "1. Title One", "2. Title Two").

Output only the list. No commentary.
`;
};

/**
 * Build handbook chapter generation prompt.
 * Uses chapter summaries instead of full previous content to reduce token usage and avoid repetition.
 */
export const buildHandbookSectionPrompt = (
  sectionTitle,
  sectionNumber,
  totalSections,
  previousChapterSummaries,
  contextChunks
) => {
  const contextText = contextChunks
    .map((chunk, idx) => `[Source ${idx + 1}]\n${chunk.content}`)
    .join('\n\n---\n\n');

  const continuitySection =
    previousChapterSummaries.length > 0
      ? `
-------------------------------------
PREVIOUS CHAPTER SUMMARIES (FOR CONTINUITY ONLY — DO NOT REPEAT)
-------------------------------------

${previousChapterSummaries
  .map((summary, index) => `Chapter ${index + 1} Summary:\n${summary}`)
  .join('\n\n')}
`
      : '';

  return `
You are writing Chapter ${sectionNumber} of ${totalSections}.

Chapter Title: ${sectionTitle}

-------------------------------------
SOURCE MATERIAL (USE ONLY THIS)
-------------------------------------
${contextText}
${continuitySection}

-------------------------------------
INSTRUCTIONS
-------------------------------------

- This chapter MUST be at least 1,400 words. Write a complete handbook chapter using ONLY the source material above. Do not invent content.
- Start your response immediately with this exact heading on the first line: ## ${sectionTitle}
- Use ### for main subsections, #### only if needed. No generic intros like "In this chapter...".
- Use short paragraphs, bullet lists (-), numbered lists (1. 2. 3.), and markdown tables where useful. Expand with examples and detail from the source to reach the word target.
- For shell or command examples: use \`inline code\` for single commands. For multi-line examples use a single code block with \`\`\`bash (not python). One code block per example; do not repeat or leave empty blocks.
- If the source does not cover something, say briefly "This topic is not covered in the source material."
- The full handbook must reach 20,000+ words; each chapter must be substantial (at least 1,400 words). Do not stop early.
- End with the last subsection or a short closing sentence; do not add meta-commentary or repeat instructions.

Begin the chapter now. First line must be: ## ${sectionTitle}
`;
};

/**
 * Build summary prompt for a generated chapter.
 * Use after each chapter to create a compact summary for continuity (keeps context window bounded).
 */
export const buildChapterSummaryPrompt = (chapterContent) => {
  return `
Summarize the following handbook chapter in 150–250 words.

Focus on: key concepts introduced, important terminology, structural flow, core takeaways.
Do NOT introduce new information. Do NOT expand beyond the original content.

Return only the summary.

-------------------------------------
CHAPTER CONTENT
-------------------------------------
${chapterContent}
`;
};

/**
 * Fallback outline when dynamic outline generation fails or when explicitly using default structure.
 */
export const HANDBOOK_SECTIONS = [
  'Introduction and Overview',
  'Getting Started',
  'Core Concepts and Architecture',
  'Key Features and Capabilities',
  'Configuration and Setup',
  'Usage Guidelines',
  'Best Practices',
  'Troubleshooting and Common Issues',
  'Advanced Topics',
  'Implementation Patterns',
  'Security and Compliance',
  'Case Studies and Examples',
  'References and Resources',
  'Conclusion',
];

export const getDefaultSections = () => HANDBOOK_SECTIONS;
