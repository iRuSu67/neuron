import { runner, type Command } from "./runner.ts";
const session = runner((message) => self.postMessage(message), 10);
self.onmessage = (event: MessageEvent<Command>) => session.receive(event.data);
