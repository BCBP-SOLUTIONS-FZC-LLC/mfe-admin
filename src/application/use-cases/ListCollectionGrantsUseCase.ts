import type { KnowledgePort } from '../../domain/repositories/KnowledgePort'

/** ListCollectionGrants: one operation of KnowledgePort, called by the presentation layer's feature hooks. */
export class ListCollectionGrantsUseCase {
  private readonly repository: Pick<KnowledgePort, 'listGrants'>

  constructor(repository: Pick<KnowledgePort, 'listGrants'>) {
    this.repository = repository
  }

  execute(...args: Parameters<KnowledgePort['listGrants']>): ReturnType<KnowledgePort['listGrants']> {
    return this.repository.listGrants(...args)
  }
}
