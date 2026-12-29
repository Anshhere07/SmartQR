export interface PublicQuestion {
  id: string;
  promptText: string;
  inputType: "CHIPS" | "TEXT" | "SINGLE_SELECT";
  options: string[];
  sortOrder: number;
  isRequired: boolean;
}

export interface PublicBusinessData {
  id: string;
  name: string;
  slug: string;
  category: string;
  address: string | null;
  location: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  googleReviewUrl: string | null;
  settings: {
    draftCount: number;
    allowCustomEdit: boolean;
    showKeywordsHint: boolean;
  } | null;
  feedbackQuestions: PublicQuestion[];
}

export interface GeneratedDraftItem {
  id: string;
  draftIndex: number;
  style?: string;
  styleLabel?: string;
  draftText: string;
  wordCount?: number;
  editedText?: string | null;
  isSelected?: boolean;
}
