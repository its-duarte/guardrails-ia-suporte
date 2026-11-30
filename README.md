# Guardrails para IA de suporte

A IA declara a decisão em campos estruturados, e o código confere esses campos antes de a resposta seguir. Inclui prompt, validador, cenários e um workflow para o **n8n**.

## O problema

Quando o cliente diz "não deu", uma IA de suporte pode repetir a pergunta, inventar um passo ou misturar assuntos. Procurar palavras no texto para evitar isso é frágil, porque cada frase nova pede mais uma regra.

## Como funciona

```mermaid
flowchart LR
    A[Contexto do atendimento] --> B[Agente com prompt]
    B --> C[Decisão em campos]
    C --> D{O código aprova?}
    D -- Sim --> E[Resposta ao cliente]
    D -- Não --> F[Revisão por uma pessoa]
```

## O que o código confere

| Guardrail | Como é conferido |
| --- | --- |
| Só passos documentados | O ID do passo precisa estar na documentação recebida |
| Sem passo repetido | O ID não pode estar entre os passos já enviados |
| Sem pergunta repetida | O ID não pode estar entre as perguntas já feitas |
| Um assunto por vez | Há um assunto atual, que não pode estar entre os pendentes |
| Escopo | Se a IA declara que o tema está fora do escopo, a ação precisa ser `recusar` |

## Estrutura

- `prompts/supervisor.md`: instruções do agente
- `src/validar-decisao.mjs`: regras conferidas pelo código
- `cenarios/cenarios.json`: contexto fictício e casos aprovados e bloqueados
- `workflows/guardrails.json`: workflow para importar no n8n

## Testes

Requer Node.js 20 ou mais recente e não tem dependências para instalar.

```bash
npm test
```

Depois de alterar o prompt, o validador ou os cenários, rode `npm run build` para atualizar o workflow.

## Como usar no n8n

1. Importe `workflows/guardrails.json`.
2. Selecione a credencial do modelo de IA e, se precisar, troque o modelo.
3. Execute o workflow. A demonstração não envia mensagens: ela termina em **Enviar resposta** ou **Encaminhar para revisão**, dois nós que só mostram o resultado.

## Limites

- Os cenários testam o **código**, com decisões prontas. Eles não medem a qualidade das respostas do modelo.
- O código confere os campos declarados. Se a mensagem disser algo diferente deles, o validador não percebe. Para reduzir esse risco, monte a mensagem com os textos documentados ou faça uma segunda checagem.
- Se a IA não seguir o formato pedido, o nó do agente pode falhar antes da validação. Em produção, trate esse erro e encaminhe o caso para uma pessoa.
- O arquivo passou no validador de workflows do `n8nac`, mas ainda não foi executado em uma instância do n8n.

## Origem

Demonstração criada do zero, com desenvolvimento assistido por IA, e inspirada em ajustes de prompt que fiz em um projeto interno. **O validador em código foi criado para esta demonstração.** A empresa e os dados são fictícios, e não há prompts da empresa aqui.
