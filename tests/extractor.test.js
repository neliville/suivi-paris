import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpenAIExtractor, extractionSchema } from '../server/services/extractor.js';

// Le mode "strict" d'OpenAI exige que chaque objet liste toutes ses propriétés
// dans "required" et interdise les propriétés supplémentaires.
function assertStrict(schema, path = 'racine') {
  if (schema.type === 'object') {
    assert.equal(schema.additionalProperties, false, `${path} : additionalProperties doit être false`);
    assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort(), `${path} : required incomplet`);
    for (const [k, v] of Object.entries(schema.properties)) assertStrict(v, `${path}.${k}`);
  }
  if (schema.type === 'array') assertStrict(schema.items, `${path}[]`);
}

describe('extracteur OpenAI', () => {
  it('a un schéma JSON compatible avec le mode strict', () => {
    assertStrict(extractionSchema);
  });

  it('renvoie null sans clé ni client', () => {
    assert.equal(createOpenAIExtractor({ apiKey: '', model: 'x' }), null);
  });

  it('envoie l’image et le schéma, puis lit la réponse JSON', async () => {
    let sent;
    const client = {
      responses: {
        create: async (params) => {
          sent = params;
          return { output_text: JSON.stringify({ tickets: [{ ref: 'r1' }] }) };
        },
      },
    };
    const extract = createOpenAIExtractor({ client, model: 'modele-test' });
    const tickets = await extract('data:image/png;base64,AAAA', { today: '2026-12-19' });

    assert.deepEqual(tickets, [{ ref: 'r1' }]);
    assert.equal(sent.model, 'modele-test');
    assert.match(sent.instructions, /2026-12-19/);
    assert.equal(sent.text.format.type, 'json_schema');
    assert.equal(sent.text.format.strict, true);
    const image = sent.input[0].content.find((c) => c.type === 'input_image');
    assert.equal(image.image_url, 'data:image/png;base64,AAAA');
  });
});
