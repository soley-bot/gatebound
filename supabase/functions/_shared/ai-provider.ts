type AiProvider = 'google' | 'openai';

type AiJsonOptions = {
  model?: string;
  instructions: string;
  input: unknown;
  schema: Record<string, unknown>;
  attachments?: Array<{ mimeType: string; base64: string }>;
};

type ProviderDefaults = {
  provider: AiProvider;
  questModel: string;
  chatModel: string;
  proofModel: string;
};

export function getAiProvider(): AiProvider {
  const provider = (Deno.env.get('AI_PROVIDER') ?? 'google').toLowerCase();

  if (provider === 'google' || provider === 'gemini') {
    return 'google';
  }

  if (provider === 'openai') {
    return 'openai';
  }

  throw new Error(`Unsupported AI_PROVIDER: ${provider}`);
}

export function getProviderDefaults(): ProviderDefaults {
  const provider = getAiProvider();

  if (provider === 'openai') {
    return {
      provider,
      questModel: Deno.env.get('OPENAI_QUEST_MODEL') ?? 'gpt-4.1-mini',
      chatModel: Deno.env.get('OPENAI_CHAT_MODEL') ?? 'gpt-4.1-mini',
      proofModel: Deno.env.get('OPENAI_PROOF_MODEL') ?? 'gpt-4.1',
    };
  }

  return {
    provider,
    questModel: Deno.env.get('GOOGLE_QUEST_MODEL') ?? Deno.env.get('GEMINI_QUEST_MODEL') ?? 'gemini-2.5-flash',
    chatModel: Deno.env.get('GOOGLE_CHAT_MODEL') ?? Deno.env.get('GEMINI_CHAT_MODEL') ?? 'gemini-2.5-flash',
    proofModel: Deno.env.get('GOOGLE_PROOF_MODEL') ?? Deno.env.get('GEMINI_PROOF_MODEL') ?? 'gemini-2.5-pro',
  };
}

export async function callAiJson(options: AiJsonOptions) {
  const provider = getAiProvider();

  if (provider === 'openai') {
    return callOpenAiJson(options);
  }

  return callGoogleJson(options);
}

async function callOpenAiJson({ model, instructions, input, schema, attachments = [] }: AiJsonOptions) {
  const apiKey = Deno.env.get('OPENAI_API_KEY');

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }

  const textInput = JSON.stringify(input);
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      instructions,
      input: attachments.length > 0
        ? [
            {
              role: 'user',
              content: [
                { type: 'input_text', text: textInput },
                ...attachments.map((attachment) => ({
                  type: 'input_image',
                  image_url: `data:${attachment.mimeType};base64,${attachment.base64}`,
                  detail: 'auto',
                })),
              ],
            },
          ]
        : textInput,
      text: {
        format: {
          type: 'json_schema',
          name: 'the_system_response',
          schema,
          strict: true,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const text = payload.output_text;

  if (typeof text !== 'string') {
    throw new Error('OpenAI response did not include output_text.');
  }

  return JSON.parse(text);
}

async function callGoogleJson({ model, instructions, input, schema, attachments = [] }: AiJsonOptions) {
  const apiKey = Deno.env.get('GOOGLE_API_KEY') ?? Deno.env.get('GEMINI_API_KEY');

  if (!apiKey) {
    throw new Error('GOOGLE_API_KEY or GEMINI_API_KEY is not configured.');
  }

  const selectedModel = model ?? 'gemini-2.5-flash';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: instructions }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              { text: JSON.stringify(input) },
              ...attachments.map((attachment) => ({
                inlineData: {
                  mimeType: attachment.mimeType,
                  data: attachment.base64,
                },
              })),
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
        },
      }),
    },
  );

  if (!response.ok) {
    const text = await response.text();

    try {
      const payload = JSON.parse(text);
      const status = payload?.error?.status;
      const message = payload?.error?.message;

      if (response.status === 429 || status === 'RESOURCE_EXHAUSTED') {
        throw new Error('Google AI quota or prepaid credits are exhausted. Add credits in Google AI Studio or switch AI_PROVIDER to another configured provider.');
      }

      if (message) {
        throw new Error(`Google AI request failed: ${response.status} ${message}`);
      }
    } catch (error) {
      if (error instanceof Error && !error.message.startsWith('Unexpected')) {
        throw error;
      }
    }

    throw new Error(`Google AI request failed: ${response.status} ${text}`);
  }

  const payload = await response.json();
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text ?? '')
    .join('');

  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('Google AI response did not include JSON text.');
  }

  return JSON.parse(text);
}
