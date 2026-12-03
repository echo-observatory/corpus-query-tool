// Vitest gives the content of a file imported with "?raw".
declare module "*?raw" {
  const content: string;
  export default content;
}
