import toast from 'react-hot-toast';

/**
 * Exibe erros de forma amigável para o utilizador.
 * Tenta mapear mensagens técnicas (NetworkError, 4xx/5xx, etc.)
 * para textos compreensíveis em português.
 */
export function alertError(error: unknown, fallbackMessage: string = 'Ocorreu um erro inesperado.') {
  let message: string | undefined;

  // Caso seja uma instância Error comum
  if (error instanceof Error) {
    message = error.message;
  }

  // Caso seja uma resposta fetch() rejeitada já convertida em texto
  if (!message && typeof error === 'string') {
    message = error;
  }

  // Mapeia mensagens técnicas para versões amigáveis
  if (message) {
    const msgLower = message.toLowerCase();
    if (msgLower.includes('failed to fetch') || msgLower.includes('network')) {
      message = 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
    } else if (msgLower.includes('timeout')) {
      message = 'Tempo de resposta excedido. Tente novamente em instantes.';
    } else if (msgLower.includes('unauthorized') || msgLower.includes('forbidden')) {
      message = 'Você não tem permissão para executar esta ação.';
    } else if (msgLower.includes('not found') || msgLower.match(/404/)) {
      message = 'Recurso não encontrado.';
    } else if (msgLower.match(/5\d{2}/) || msgLower.includes('internal')) {
      message = 'Erro interno no servidor. Tente novamente mais tarde.';
    }
  }

  // Garantia de fallback
  if (!message || message.trim() === '') {
    message = fallbackMessage;
  }

  // Log completo para debugging
  console.error(error);

  // Exibe toast ao usuário
  toast.error(message);
} 