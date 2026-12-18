import type { KnowledgePort } from '../../domain/repositories/KnowledgePort'

/** PutCollectionRetention: one operation of KnowledgePort, called by the presentation layer's feature hooks. */
export class PutCollectionRetentionUseCase {
  private readonly repository: Pick<KnowledgePort, 'putRetention'>

  constructor(repository: Pick<KnowledgePort, 'putRetention'>) {
    this.repository = repository
  }

  execute(...args: Parameters<KnowledgePort['putRetention']>): ReturnType<KnowledgePort['putRetention']> {
    return this.repository.putRetention(...args)
  }
}
