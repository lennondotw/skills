export interface DocumentMeta {
  lang: string;
  title: string;
  /** One or two sentences that state the conclusion; shown beside the title. */
  summary: string;
  /** Short facts such as status, date and owner. */
  facts?: string[];
}
