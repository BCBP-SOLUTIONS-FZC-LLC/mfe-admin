import type { KnowledgePort } from '../../domain/repositories/KnowledgePort'

/** GetCollection: one operation of KnowledgePort, called by the presentation layer's feature hooks. */
export class GetCollectionUseCase {
  private readonly repository: Pick<KnowledgePort, 'get'>

  constructor(repository: Pick<KnowledgePort, 'get'>) {
    this.repository = repository
  }

  execute(...args: Parameters<KnowledgePort['get']>): ReturnType<KnowledgePort['get']> {
    return this.repository.get(...args)
  }
}
