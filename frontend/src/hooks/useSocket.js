import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socketInstance = null;

export const useSocket = (userId, role, handlers = {}) => {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!userId) return;

    if (!socketInstance) {
      socketInstance = io(SOCKET_URL, { transports: ['websocket'] });
    }

    const socket = socketInstance;

    // Register so backend can maintain mechanicSocketMap
    socket.emit('register_user', { userId, role });

    const events = [
      'new_request',
      'request_taken',
      'request_cancelled',
      'request_accepted',
      'request_updated',
      'job_completed',
    ];

    events.forEach((event) => {
      socket.off(event); // avoid duplicate listeners
      socket.on(event, (data) => {
        if (handlersRef.current[event]) {
          handlersRef.current[event](data);
        }
      });
    });

    return () => {
      events.forEach((event) => socket.off(event));
    };
  }, [userId, role]);

  return socketInstance;
};
