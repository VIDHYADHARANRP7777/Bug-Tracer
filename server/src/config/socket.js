import { Server } from 'socket.io';
import { env } from './env.js';

let ioInstance = null;

export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('bug:join', (bugId) => {
      if (bugId) {
        socket.join(`bug:${bugId}`);
      }
    });

    socket.on('bug:leave', (bugId) => {
      if (bugId) {
        socket.leave(`bug:${bugId}`);
      }
    });

    socket.on('bug:typing', ({ bugId, user }) => {
      if (bugId && user) {
        socket.to(`bug:${bugId}`).emit('bug:typing', { bugId, user });
      }
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;
