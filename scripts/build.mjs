// Gera o workflow importável a partir do prompt, do validador e do cenário de demonstração.
import { readFileSync, writeFileSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const ler = (arquivo) => readFileSync(new URL(arquivo, raiz), 'utf8');
const { contexto, base } = JSON.parse(ler('cenarios/cenarios.json'));
const funcao = ler('src/validar-decisao.mjs').replace('export function', 'function');

const no = (id, name, type, typeVersion, position, parameters) => ({ id, name, type, typeVersion, position, parameters });
const para = (node) => [{ node, type: 'main', index: 0 }];
const ia = (type) => ({ [type]: [[{ node: 'Agente de suporte', type, index: 0 }]] });
const campos = (...itens) => ({
  assignments: { assignments: itens.map(([name, value], i) => ({ id: `campo-${i}`, name, value, type: 'string' })) },
  options: {},
});

const texto = { type: 'string' };
const listaTexto = { type: 'array', items: texto };
const schema = {
  type: 'object',
  properties: {
    dentroDoEscopo: { type: 'boolean' },
    acao: { type: 'string', enum: ['orientar', 'perguntar', 'escalar', 'recusar'] },
    assuntoAtual: texto,
    assuntosPendentes: listaTexto,
    passosIds: listaTexto,
    perguntaId: { type: ['string', 'null'] },
    mensagem: texto,
  },
  required: Object.keys(base),
};

const fluxo = {
  name: 'demo-guardrails-suporte',
  nodes: [
    no('g1', 'Executar demo', 'n8n-nodes-base.manualTrigger', 1, [0, 0], {}),
    no('g2', 'Contexto do atendimento', 'n8n-nodes-base.set', 3.4, [220, 0], {
      mode: 'raw', jsonOutput: JSON.stringify(contexto, null, 2), options: {},
    }),
    no('g3', 'Agente de suporte', '@n8n/n8n-nodes-langchain.agent', 1.7, [460, 0], {
      promptType: 'define',
      text: '={{ JSON.stringify($json) }}',
      hasOutputParser: true,
      options: { systemMessage: ler('prompts/supervisor.md'), maxIterations: 3 },
    }),
    no('g4', 'Modelo de IA', '@n8n/n8n-nodes-langchain.lmChatOpenAi', 1.2, [400, 220], {
      model: { __rl: true, mode: 'id', value: 'gpt-4o-mini' }, options: {},
    }),
    no('g5', 'Formato da decisão', '@n8n/n8n-nodes-langchain.outputParserStructured', 1.2, [600, 220], {
      schemaType: 'manual', inputSchema: JSON.stringify(schema, null, 2),
    }),
    no('g6', 'Conferir decisão', 'n8n-nodes-base.code', 2, [780, 0], {
      jsCode: `${funcao}\nconst decisao = $input.first().json.output;\nconst contexto = $('Contexto do atendimento').first().json;\nreturn [{ json: { ...validarDecisao(decisao, contexto), mensagem: decisao?.mensagem ?? '' } }];`,
    }),
    no('g7', 'Decisão aprovada?', 'n8n-nodes-base.if', 2.2, [1000, 0], {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [{
          id: 'aprovada', leftValue: '={{ $json.aprovada }}', rightValue: '',
          operator: { type: 'boolean', operation: 'true', singleValue: true },
        }],
        combinator: 'and',
      },
      options: {},
    }),
    no('g8', 'Enviar resposta', 'n8n-nodes-base.set', 3.4, [1240, -100],
      campos(['destino', 'cliente'], ['mensagem', '={{ $json.mensagem }}'])),
    no('g9', 'Encaminhar para revisão', 'n8n-nodes-base.set', 3.4, [1240, 100],
      campos(['destino', 'pessoa'], ['motivo', "={{ $json.erros.join(', ') }}"])),
  ],
  connections: {
    'Executar demo': { main: [para('Contexto do atendimento')] },
    'Contexto do atendimento': { main: [para('Agente de suporte')] },
    'Modelo de IA': ia('ai_languageModel'),
    'Formato da decisão': ia('ai_outputParser'),
    'Agente de suporte': { main: [para('Conferir decisão')] },
    'Conferir decisão': { main: [para('Decisão aprovada?')] },
    'Decisão aprovada?': { main: [para('Enviar resposta'), para('Encaminhar para revisão')] },
  },
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none' },
};
writeFileSync(new URL('workflows/guardrails.json', raiz), `${JSON.stringify(fluxo, null, 2)}\n`);
