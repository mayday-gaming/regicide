// Sequencer: a FIFO queue of async tasks. The model emits events instantly;
// the queue replays them one beat at a time and reports when it is idle.
export class Sequencer {
  #queue = [];
  #running = false;
  onIdle = () => {};

  get busy() { return this.#running; }

  push(task) {
    this.#queue.push(task);
    if (!this.#running) this.#run();
  }

  async #run() {
    this.#running = true;
    while (this.#queue.length) {
      try { await this.#queue.shift()(); } catch (err) { console.error(err); }
    }
    this.#running = false;
    this.onIdle();
  }
}
