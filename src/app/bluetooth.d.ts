// Só a parte do Web Bluetooth que a página usa
interface Caracteristica extends EventTarget {
  readonly value?: DataView;
  readValue(): Promise<DataView>;
  startNotifications(): Promise<Caracteristica>;
  writeValue(v: Uint8Array<ArrayBuffer>): Promise<void>;
  writeValueWithResponse?(v: Uint8Array<ArrayBuffer>): Promise<void>;
}
interface Aparelho extends EventTarget {
  readonly gatt: {
    readonly connected: boolean;
    connect(): Promise<{ getPrimaryService(id: string): Promise<{ getCharacteristic(id: string): Promise<Caracteristica> }> }>;
    disconnect(): void;
  };
}
interface Navigator {
  readonly bluetooth?: {
    requestDevice(o: { filters: { services?: string[]; name?: string }[]; optionalServices: string[] }): Promise<Aparelho>;
  };
}
