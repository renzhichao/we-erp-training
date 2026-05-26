import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EventRetryService {
  private readonly logger = new Logger(EventRetryService.name);
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY_MS = 1000;

  async withRetry<T>(
    operation: () => Promise<T>,
    context: string,
  ): Promise<T | null> {
    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= this.MAX_RETRIES; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        this.logger.error(
          `[EventRetry] ${context} failed (attempt ${attempt}/${this.MAX_RETRIES}): ${lastError.message}`,
        );
        if (attempt < this.MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, this.RETRY_DELAY_MS));
        }
      }
    }
    this.logger.error(
      `[EventRetry] ${context} permanently failed after ${this.MAX_RETRIES} attempts: ${lastError!.message}`,
    );
    return null;
  }
}
