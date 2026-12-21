// Solo para la build "artifact": Phaser llega como global desde un CDN.
const P = (window as unknown as { Phaser: unknown }).Phaser;
export default P;
