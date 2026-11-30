# Review Demo Server

A throwaway Xfce desktop with a VNC server, for App Store and Google
Play reviewers, who need a computer to connect to. It has no browser or
terminal, keeps nothing between restarts, and runs without Linux
capabilities.

```sh
cd demo/review-server
DEMO_VNC_PASSWORD='pick-8-chars' docker compose up -d --build
```

Open TCP 5900 (or `DEMO_VNC_PORT`) on the host's firewall, then put the
host's public address, the port and the password in the review notes
(`apps/mobile/store/README.md`, Review Notes). VNC passwords are at
most 8 characters, and VNC itself is not encrypted, so use a password
made only for this server and take it down after review.

Tried locally with Podman: the Android app connects with the typed
address, port and password and shows the desktop.
