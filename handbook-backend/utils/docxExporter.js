import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

/**
 * Converts markdown content to DOCX with bookmarks
 */
export const generateDOCX = async (content, title = 'Handbook') => {
  const sections = parseMarkdownSections(content);
  
  const children = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({ text: '' }), // Empty line
  ];
  
  // Add table of contents
  children.push(
    new Paragraph({
      text: 'Table of Contents',
      heading: HeadingLevel.HEADING_1,
    })
  );
  
  sections.forEach((section, index) => {
    if (section.heading) {
      children.push(
        new Paragraph({
          text: `${index + 1}. ${section.heading}`,
        })
      );
    }
  });
  
  children.push(new Paragraph({ text: '' }));
  
  // Add content sections
  sections.forEach((section) => {
    if (section.heading) {
      children.push(
        new Paragraph({
          text: section.heading,
          heading: HeadingLevel.HEADING_1,
        })
      );
    }
    
    if (section.content) {
      const paragraphs = section.content.split('\n\n').filter(p => p.trim());
      paragraphs.forEach(para => {
        children.push(
          new Paragraph({
            children: [new TextRun(para.trim())],
          })
        );
      });
    }
    
    children.push(new Paragraph({ text: '' }));
  });
  
  const doc = new Document({
    sections: [{
      children,
    }],
  });
  
  // Return buffer for Node.js (not browser blob)
  return Packer.toBuffer(doc);
};

/**
 * Parse markdown into sections by ## (chapter) headings. Handles ## and # as top-level.
 */
const parseMarkdownSections = (markdown) => {
  const sections = [];
  const lines = markdown.split('\n');
  let currentSection = { heading: null, content: [] };

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)$/);   // # Title
    const h2 = line.match(/^##\s+(.+)$/); // ## Chapter
    const headingMatch = h2 || h1;
    if (headingMatch) {
      if (currentSection.heading || currentSection.content.some((l) => l.trim())) {
        sections.push({
          heading: currentSection.heading,
          content: currentSection.content.join('\n'),
        });
      }
      currentSection = {
        heading: headingMatch[1].trim(),
        content: [],
      };
    } else {
      currentSection.content.push(line);
    }
  }

  if (currentSection.heading || currentSection.content.some((l) => l.trim())) {
    sections.push({
      heading: currentSection.heading,
      content: currentSection.content.join('\n'),
    });
  }

  return sections;
};
