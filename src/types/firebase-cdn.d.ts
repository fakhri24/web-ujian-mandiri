declare module "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js" {
  export function getApps(): unknown[];
  export function getApp(): unknown;
  export function initializeApp(config: Record<string, string>): unknown;
}

declare module "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js" {
  export interface DocSnapshot {
    id: string;
    exists(): boolean;
    data(): Record<string, unknown>;
  }
  export interface QuerySnapshot {
    docs: DocSnapshot[];
  }
  export interface WriteBatch {
    set(ref: unknown, data: Record<string, unknown>): void;
    commit(): Promise<void>;
  }
  export function getFirestore(app: unknown): unknown;
  export function doc(db: unknown, ...segments: string[]): unknown;
  export function collection(db: unknown, name: string): unknown;
  export function getDoc(ref: unknown): Promise<DocSnapshot>;
  export function setDoc(ref: unknown, data: Record<string, unknown>): Promise<void>;
  export function getDocs(ref: unknown): Promise<QuerySnapshot>;
  export function writeBatch(db: unknown): WriteBatch;
}
