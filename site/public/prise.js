// Reçoit le son du micro, loin de la page, et le lui passe par petits morceaux
class Prise extends AudioWorkletProcessor {
  process([entree]) {
    if (entree[0]) this.port.postMessage(entree[0].slice());
    return true;
  }
}
registerProcessor("prise", Prise);
