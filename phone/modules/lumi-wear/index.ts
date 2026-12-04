import { requireNativeModule } from 'expo-modules-core';

export type WearNode = { id: string; name: string };
export type WearMessage = { path: string; text: string; from: string };

type LumiWearModule = {
  getConnectedNodes(): Promise<WearNode[]>;
  sendMessage(path: string, text: string): Promise<number>;
  addListener(event: 'onMessage', cb: (m: WearMessage) => void): { remove(): void };
};

const LumiWear = requireNativeModule<LumiWearModule>('LumiWear');
export default LumiWear;
