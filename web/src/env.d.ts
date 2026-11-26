/// <reference types="vite/client" />

declare module 'virtual:intern-record' {
  import type { InternRecordData } from './types/graph';
  const data: InternRecordData;
  export default data;
}
