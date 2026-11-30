import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarDecisao } from '../src/validar-decisao.mjs';

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
const { contexto, base, casos } = JSON.parse(ler('cenarios/cenarios.json'));
const fluxo = JSON.parse(ler('workflows/guardrails.json'));
const no = (nome) => fluxo.nodes.find((n) => n.name === nome);

for (const caso of casos) {
  test(caso.nome, () => {
    const r = validarDecisao({ ...base, ...caso.muda }, contexto);
    assert.deepEqual(r.erros, caso.erros);
    assert.equal(r.aprovada, caso.erros.length === 0);
  });
}

test('saída vazia ou incompleta nunca é aprovada', () => {
  for (const decisao of [null, undefined, {}, 'texto', { ...base, mensagem: ' ' }, { ...base, passosIds: 'impressora-02' }]) {
    assert.equal(validarDecisao(decisao, contexto).aprovada, false);
  }
});

test('o Code node roda a mesma regra de src/', () => {
  const rodar = (output) => new Function('$input', '$', no('Conferir decisão').parameters.jsCode)(
    { first: () => ({ json: { output } }) },
    () => ({ first: () => ({ json: contexto }) }),
  )[0].json;
  assert.equal(rodar(base).aprovada, true);
  assert.equal(rodar({ ...base, passosIds: ['impressora-01'] }).aprovada, false);
  assert.equal(rodar(undefined).aprovada, false);
});

test('o workflow usa o prompt do arquivo e separa aprovado de reprovado', () => {
  assert.equal(no('Agente de suporte').parameters.options.systemMessage, ler('prompts/supervisor.md'));
  const [sim, nao] = fluxo.connections['Decisão aprovada?'].main;
  assert.equal(sim[0].node, 'Enviar resposta');
  assert.equal(nao[0].node, 'Encaminhar para revisão');
});
