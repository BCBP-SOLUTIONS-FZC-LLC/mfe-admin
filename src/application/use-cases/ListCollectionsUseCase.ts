import type { KnowledgePort } from '../../domain/repositories/KnowledgePort'

/** ListCollections: one operation of KnowledgePort, called by the presentation layer's feature hooks. */
export class ListCollectionsUseCase {
  private readonly repository: Pick<KnowledgePort, 'list'>

  constructor(repository: Pick<KnowledgePort, 'list'>) {
    this.repository = repository
  }

  execute(...args: Parameters<KnowledgePort['list']>): ReturnType<KnowledgePort['list']> {
    return this.repository.list(...args)
  }
}
