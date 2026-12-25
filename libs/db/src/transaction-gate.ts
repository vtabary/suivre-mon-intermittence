/**
 * Keeps everything else waiting while a transaction uses the only connection.
 *
 * Both methods check in a loop, because another transaction can start before their turn. Nothing
 * must be awaited between this check and what follows, not even a function that would do it.
 */
export class TransactionGate {
  #inProgress: Promise<void> | undefined;

  /** Runs a query once no transaction is in progress. */
  async pass<Result>(query: () => Promise<Result>): Promise<Result> {
    while (this.#inProgress) await this.#inProgress;
    return query();
  }

  /** Runs a transaction once the previous ones are over. */
  async hold<Result>(transaction: () => Promise<Result>): Promise<Result> {
    while (this.#inProgress) await this.#inProgress;
    const { promise, resolve } = Promise.withResolvers<undefined>();
    this.#inProgress = promise;
    try {
      return await transaction();
    } finally {
      this.#inProgress = undefined;
      resolve(undefined);
    }
  }
}
