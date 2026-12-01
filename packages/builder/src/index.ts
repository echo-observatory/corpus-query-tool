export interface BuildOptions {
  // Corpus snapshot, as a zip or a folder.
  snapshot: string;
  // Output folder for the release.
  out: string;
}

export async function buildRelease(_options: BuildOptions): Promise<void> {
  throw new Error("Not implemented yet.");
}
