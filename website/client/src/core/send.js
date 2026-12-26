// Where the pages send their questions: to the server. The free copy online has none, so there online/page.js takes the place of this file.
export const send = (path, init) => fetch('/api' + path, init);
export const startAgain = null;
