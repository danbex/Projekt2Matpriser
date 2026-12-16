import "server-only";
import { createCoreService, type CoreService } from "@/core/service";
import { DEFAULT_DB_FILE, openDb } from "@/db/client";

let service: CoreService | undefined;

/** The core service for web pages, backed by the local database file. */
export function getCoreService(): CoreService {
  if (!service) {
    service = createCoreService({ db: openDb(DEFAULT_DB_FILE), fetcher: fetch });
  }
  return service;
}
