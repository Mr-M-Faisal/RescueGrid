import { sessionKey } from "../config/db.js";
export function registerRooms(io, authenticate) {
  io.use(async (socket, next) => {
    try {
      socket.data = await authenticate(socket.handshake.auth.token);
      next();
    } catch {
      next(Error("Unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    const { id, role } = socket.data;
    socket.join(["user:" + id, sessionKey(socket.handshake.auth.token)]);
    if (role === "dispatcher") socket.join("dispatch");
    if (role === "hospital") socket.join("hospital:" + socket.data.hospital);
    if (role === "paramedic") socket.join("inventory");
    if (role === "admin") socket.join("audit");
    const timer = setInterval(async () => {
      try {
        await authenticate(socket.handshake.auth.token);
      } catch {
        socket.disconnect();
      }
    }, 30000);
    socket.on("disconnect", () => clearInterval(timer));
  });
}
