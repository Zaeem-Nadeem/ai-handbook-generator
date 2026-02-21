export const buildChatPrompt = (userMessage, contextChunks) => {
  const contextText = contextChunks
    .map((chunk, idx) => `[Context ${idx + 1}]\n${chunk.content}`)
    .join('\n\n---\n\n');
  
  return `You are a helpful assistant that answers questions based on the provided document context.

Context from documents:
${contextText}

User Question: ${userMessage}

Instructions:
1. Answer the question using ONLY information from the provided context.
2. If the context doesn't contain enough information to answer the question, say so explicitly.
3. Cite which context section(s) you're using when relevant.
4. Be concise but thorough.
5. If asked about something not in the context, politely decline and suggest what information would be needed.

Answer:`;
};
