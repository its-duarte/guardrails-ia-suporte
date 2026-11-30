// Confere a decisão declarada pela IA contra os fatos do atendimento.
// Nenhuma regra interpreta o texto da mensagem: só os campos estruturados.
export function validarDecisao(decisao, contexto) {
  const ACOES = ['orientar', 'perguntar', 'escalar', 'recusar'];
  const lista = (valor) => (Array.isArray(valor) ? valor : []);
  const d = decisao && typeof decisao === 'object' ? decisao : {};
  const c = contexto && typeof contexto === 'object' ? contexto : {};

  const documentados = new Set(lista(c.passosDocumentados).map((passo) => passo.id));
  const enviados = new Set(lista(c.passosJaEnviados));
  const permitidas = new Set(lista(c.perguntasPermitidas).map((pergunta) => pergunta.id));
  const feitas = new Set(lista(c.perguntasJaFeitas));
  const passos = lista(d.passosIds);
  const pergunta = d.perguntaId ?? null;
  const erros = [];

  if (!ACOES.includes(d.acao)) erros.push('acao_invalida');
  if (typeof d.dentroDoEscopo !== 'boolean') erros.push('escopo_nao_declarado');
  if (typeof d.mensagem !== 'string' || d.mensagem.trim() === '') erros.push('mensagem_vazia');
  if (typeof d.assuntoAtual !== 'string' || d.assuntoAtual.trim() === '') erros.push('assunto_nao_declarado');
  if (!Array.isArray(d.passosIds) || !Array.isArray(d.assuntosPendentes)) erros.push('lista_invalida');

  if ((d.dentroDoEscopo === false) !== (d.acao === 'recusar')) erros.push('escopo_e_acao_divergentes');
  if (lista(d.assuntosPendentes).includes(d.assuntoAtual)) erros.push('assunto_atual_tambem_pendente');

  if (passos.some((id) => !documentados.has(id))) erros.push('passo_sem_documentacao');
  if (passos.some((id) => enviados.has(id))) erros.push('passo_repetido');
  if (new Set(passos).size !== passos.length) erros.push('passo_duplicado');
  if (d.acao === 'orientar' && passos.length === 0) erros.push('orientacao_sem_passo');
  if (d.acao !== 'orientar' && passos.length > 0) erros.push('passo_fora_de_orientacao');

  if (pergunta !== null && !permitidas.has(pergunta)) erros.push('pergunta_nao_permitida');
  if (pergunta !== null && feitas.has(pergunta)) erros.push('pergunta_repetida');
  if (d.acao === 'perguntar' && pergunta === null) erros.push('pergunta_nao_declarada');
  if ((d.acao === 'escalar' || d.acao === 'recusar') && pergunta !== null) erros.push('pergunta_indevida');

  return { aprovada: erros.length === 0, erros };
}
