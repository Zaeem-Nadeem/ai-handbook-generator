export const buildHandbookSectionPrompt = (
  sectionTitle,
  sectionNumber,
  totalSections,
  previousSections,
  contextChunks
) => {
  const contextText = contextChunks
    .map((chunk, idx) => `[Context ${idx + 1}]\n${chunk.content}`)
    .join('\n\n---\n\n');
  
  const previousContent = previousSections.length > 0
    ? `\n\nPrevious sections for context:\n${previousSections.join('\n\n---\n\n')}`
    : '';
  
  return `Generate Section ${sectionNumber} of ${totalSections}: "${sectionTitle}"

Context from source documents:
${contextText}
${previousContent}

Requirements:
1. Write a comprehensive section about "${sectionTitle}" using ONLY information from the provided context.
2. If information is missing, state clearly that it's not available in the source documents. DO NOT invent details.
3. Ensure continuity with previous sections if applicable.
4. Use markdown formatting with appropriate headings (## for main heading, ### for subsections).
5. Aim for approximately 1000-1500 words for this section.
6. Make it detailed, well-structured, and professional.

Generate the section content now:`;
};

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
  'API Reference',
  'Security Considerations',
  'Performance Optimization',
  'Integration Guide',
  'Examples and Use Cases',
  'Maintenance and Updates',
  'Glossary and Terminology',
  'References and Resources',
  'Appendices',
  'Conclusion',
  'Index',
];
