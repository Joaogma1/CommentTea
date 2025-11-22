/**
 * @class CommentDiffAnalyzer
 * @description Utility para comparar e analisar diferenças entre extrações de comentários
 *
 * Design Decision: Esta classe fornece ferramentas para rastrear comentários por ID,
 * identificar quais comentários foram adicionados ou removidos entre extrações,
 * e mesclar resultados mantendo todos os comentários únicos.
 */
export class CommentDiffAnalyzer {
  /**
   * @description Compara duas extrações e identifica diferenças por ID
   * @param {ExtractionResult} oldResult - Resultado da extração anterior
   * @param {ExtractionResult} newResult - Resultado da extração nova
   * @returns {Object} Relatório de diferenças
   */
  static compareExtractions(oldResult, newResult) {
    const oldIds = new Set(oldResult.getExtractedCommentIds());
    const newIds = new Set(newResult.getExtractedCommentIds());

    // Comentários que foram adicionados (presentes no novo, ausentes no antigo)
    const addedIds = Array.from(newIds).filter(id => !oldIds.has(id));

    // Comentários que desapareceram (presentes no antigo, ausentes no novo)
    const removedIds = Array.from(oldIds).filter(id => !newIds.has(id));

    // Comentários que permaneceram
    const keptIds = Array.from(oldIds).filter(id => newIds.has(id));

    // Encontra os objetos Comment completos
    const addedComments = newResult.comments.filter(c => addedIds.includes(c.id));
    const removedComments = oldResult.comments.filter(c => removedIds.includes(c.id));

    console.log(`[CommentDiffAnalyzer] Comparison: ${addedIds.length} added, ${removedIds.length} removed, ${keptIds.length} kept`);

    return {
      oldCount: oldIds.size,
      newCount: newIds.size,
      addedCount: addedIds.length,
      removedCount: removedIds.length,
      keptCount: keptIds.length,
      addedIds,
      removedIds,
      keptIds,
      addedComments,
      removedComments,
      hasChanges: addedIds.length > 0 || removedIds.length > 0,
      hasNewComments: addedIds.length > 0
    };
  }

  /**
   * @description Mescla duas extrações mantendo todos os comentários únicos
   * @param {ExtractionResult} oldResult - Resultado da extração anterior
   * @param {ExtractionResult} newResult - Resultado da extração nova
   * @returns {Object} Dados mesclados para criar novo ExtractionResult
   */
  static mergeExtractions(oldResult, newResult) {
    // Cria mapa de comentários por ID para evitar duplicatas
    const commentMap = new Map();

    // Adiciona comentários antigos primeiro
    oldResult.comments.forEach(comment => {
      commentMap.set(comment.id, comment);
    });

    // Sobrescreve/adiciona com comentários novos (versão mais recente prevalece)
    newResult.comments.forEach(comment => {
      commentMap.set(comment.id, comment);
    });

    // Converte mapa de volta para array
    const mergedComments = Array.from(commentMap.values());

    // Separa top-level e replies
    const topLevelComments = mergedComments.filter(c => !c.isReply);
    const replyComments = mergedComments.filter(c => c.isReply);

    // IDs únicos
    const mergedCommentIds = Array.from(commentMap.keys());

    // Calcula estatísticas mescladas
    const expectedCount = newResult.expectedCount || oldResult.expectedCount || 0;
    const extractedCount = mergedComments.length;
    const missingCount = expectedCount > 0 ? Math.max(0, expectedCount - extractedCount) : 0;
    const countMismatch = expectedCount > 0 && extractedCount !== expectedCount;

    console.log(`[CommentDiffAnalyzer] Merged ${mergedComments.length} unique comments (${topLevelComments.length} top-level + ${replyComments.length} replies)`);

    return {
      platform: newResult.platform,
      metadata: newResult.metadata,
      comments: mergedComments,
      extractedAt: newResult.extractedAt, // Usa timestamp mais recente
      status: newResult.status,
      error: newResult.error,
      extractionMethod: newResult.extractionMethod,
      expectedCount: expectedCount,
      extractedCount: extractedCount,
      extractedTopLevelCount: topLevelComments.length,
      extractedReplyCount: replyComments.length,
      missingCount: missingCount,
      countMismatch: countMismatch,
      extractedCommentIds: mergedCommentIds,
      retryAttempt: newResult.retryAttempt,
      // Adiciona flag indicando que foi mesclado
      wasMerged: true,
      mergedFromAttempts: [oldResult.retryAttempt || 0, newResult.retryAttempt || 0]
    };
  }

  /**
   * @description Analisa a qualidade da extração
   * @param {ExtractionResult} result - Resultado da extração
   * @returns {Object} Análise de qualidade
   */
  static analyzeQuality(result) {
    const stats = result.getMissingCommentStats();
    const hasExpectedCount = result.expectedCount && result.expectedCount > 0;

    let quality = 'unknown';
    let message = '';

    if (!hasExpectedCount) {
      quality = 'unknown';
      message = 'Contagem esperada não disponível';
    } else if (stats.matchPercentage === 100) {
      quality = 'perfect';
      message = '✓ Todos os comentários foram extraídos';
    } else if (stats.matchPercentage >= 95) {
      quality = 'excellent';
      message = `Quase completo (${stats.matchPercentage}%)`;
    } else if (stats.matchPercentage >= 80) {
      quality = 'good';
      message = `Maioria extraída (${stats.matchPercentage}%)`;
    } else if (stats.matchPercentage >= 50) {
      quality = 'partial';
      message = `Extração parcial (${stats.matchPercentage}%)`;
    } else {
      quality = 'poor';
      message = `Extração incompleta (${stats.matchPercentage}%)`;
    }

    return {
      quality,
      message,
      matchPercentage: stats.matchPercentage,
      missingCount: stats.missingCount,
      hasAllComments: stats.matchPercentage === 100,
      needsRetry: stats.needsRetry
    };
  }

  /**
   * @description Identifica padrões de comentários faltantes
   * @param {ExtractionResult} result - Resultado da extração
   * @returns {Object} Análise de padrões
   */
  static analyzePatterns(result) {
    const topLevelComments = result.comments.filter(c => !c.isReply);
    const replyComments = result.comments.filter(c => c.isReply);

    // Analisa threads com respostas
    const threadsWithReplies = topLevelComments.filter(c => c.hasReplies && c.replyCount > 0);

    // Verifica se todas as respostas declaradas foram extraídas
    let declaredReplies = 0;
    let actualReplies = 0;

    threadsWithReplies.forEach(comment => {
      declaredReplies += comment.replyCount;
      const commentReplies = replyComments.filter(r => r.parentId === comment.id);
      actualReplies += commentReplies.length;
    });

    const missingReplies = Math.max(0, declaredReplies - actualReplies);

    return {
      totalThreads: topLevelComments.length,
      threadsWithReplies: threadsWithReplies.length,
      declaredReplies,
      actualReplies,
      missingReplies,
      replyExtractionRate: declaredReplies > 0 ? Math.round((actualReplies / declaredReplies) * 100) : 100,
      possibleReplyGaps: missingReplies > 0
    };
  }
}
