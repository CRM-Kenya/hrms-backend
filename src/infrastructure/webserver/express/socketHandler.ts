import { Server } from 'socket.io';
import eventEmitter from './eventEmitter';

export const socketHandler = (io: Server) => {
  eventEmitter.on('updatedDataList', (updatedDataList:any) => {
    try {
      io.emit('updatedDataList', updatedDataList);
    } catch (error) {
      console.error('Error emitting updated data list:', error);
    }
  });
};
