import { useEffect } from "react";
import { connectTargetStream } from "../services/websocket";
import { targetStore } from "../store/targetStore";

export default function useTargetStream() {
  useEffect(() => {
    const connection = connectTargetStream({
      onBatch: (batch) => targetStore.enqueueBatch(batch),
      onStatusChange: (status) => targetStore.updateConnection(status),
    });

    return () => {
      connection.close();
    };
  }, []);
}
