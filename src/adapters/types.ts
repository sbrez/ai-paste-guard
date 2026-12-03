/** The element the user types the prompt into. */
export type PromptInput = HTMLElement;

/**
 * Site-specific knowledge. Every selector for a site lives in its adapter, so when a site
 * changes its DOM only one file needs updating.
 */
export interface SiteAdapter {
  readonly id: 'claude' | 'chatgpt' | 'gemini' | 'fixture';
  /** Returns the prompt input currently mounted in the page, if any. */
  findInput(root: ParentNode): PromptInput | null;
}
