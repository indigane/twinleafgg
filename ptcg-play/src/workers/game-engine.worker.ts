/// <reference lib="webworker" />

import { Core, Client, State, Action, CardManager, CardList } from 'ptcg-server/src/browser';
import { SimpleBot } from 'ptcg-server/src/simple-bot/simple-bot';

const cardManager = new CardManager();
const cardList = new CardList();
cardManager.defineSet(cardList.set);

class GameEngine {
  public core: Core;
  private clients: Client[] = [];
  private bot: SimpleBot;

  constructor() {
    this.core = new Core();
    this.bot = new SimpleBot(this.core);
  }

  public onMessage(message: string, data: any, id: string): void {
    try {
      switch (message) {
        case 'game:join':
          this.join(data, id);
          return;
        case 'game:action':
          this.dispatch(data.clientId, data.action, id);
          return;
      }
      this.postResponse(id, 'Unknown message: ' + message);
    } catch (error) {
      this.postError(id, error.message);
    }
  }

  private join(options: { name: string, deck: string[] }, id: string) {
    const client = this.core.join(options);
    this.clients.push(client);
    client.onStateChange = (state: State) => this.onStateChange(client, state);
    this.postResponse(id, { clientId: client.id });

    // If we have two players, start the game
    if (this.clients.length === 2) {
      this.core.start();
    }
  }

  private dispatch(clientId: number, action: Action, id: string) {
    const client = this.clients.find(c => c.id === clientId);
    if (client) {
      client.dispatch(action);
    }
    this.postResponse(id, 'ok');
  }

  private onStateChange(client: Client, state: State) {
    // Notify the main thread about the state change
    this.postEvent('state:update', { clientId: client.id, state });
  }

  private postResponse(id: string, data: any): void {
    postMessage({ id, data });
  }

  private postError(id: string, error: string): void {
    postMessage({ id, error });
  }

  private postEvent(event: string, data: any): void {
    postMessage({ event, data });
  }
}

const gameEngine = new GameEngine();

addEventListener('message', ({ data }) => {
  if (data && data.id) {
    gameEngine.onMessage(data.message, data.data, data.id);
  }
});

import { botDeck } from './deck';

// Create a bot and join the game
gameEngine.onMessage('game:join', { name: 'Bot', deck: botDeck }, 'bot-join');
