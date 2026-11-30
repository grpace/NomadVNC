#!/bin/sh
# Starts the demo desktop on VNC port 5900 with the password from
# DEMO_VNC_PASSWORD (VNC uses at most 8 characters of it).
set -eu
if [ -z "${DEMO_VNC_PASSWORD:-}" ]; then
  echo "DEMO_VNC_PASSWORD is not set" >&2
  exit 1
fi
mkdir -p "$HOME/.vnc"
printf '%s\n' "$DEMO_VNC_PASSWORD" | vncpasswd -f > "$HOME/.vnc/passwd"
chmod 600 "$HOME/.vnc/passwd"
unset DEMO_VNC_PASSWORD

Xvnc :0 -rfbport 5900 -SecurityTypes VncAuth -PasswordFile "$HOME/.vnc/passwd" \
  -geometry "${DEMO_GEOMETRY:-1600x1000}" -depth 24 -AlwaysShared \
  -localhost=0 -nolisten tcp &
xvnc=$!
export DISPLAY=:0
for _ in 1 2 3 4 5 6 7 8 9 10; do
  [ -e /tmp/.X11-unix/X0 ] && break
  sleep 0.5
done
# Debian's wallpaper on every monitor xfdesktop might name.
( sleep 4
  for prop in $(xfconf-query -c xfce4-desktop -l 2>/dev/null | grep last-image); do
    xfconf-query -c xfce4-desktop -p "$prop" -s /usr/share/images/desktop-base/default
  done ) &
# Restart the desktop if someone logs out of it.
while kill -0 "$xvnc" 2>/dev/null; do
  dbus-launch --exit-with-session startxfce4 || true
  sleep 1
done
