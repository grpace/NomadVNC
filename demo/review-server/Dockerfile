# A throwaway Linux desktop with a VNC server, for app store reviewers
# (and anyone trying NomadVNC) to connect to. Nothing persists: the
# container starts from this image every time.
FROM debian:trixie-slim

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      tigervnc-standalone-server tigervnc-tools dbus-x11 \
      xfce4-session xfwm4 xfce4-panel xfdesktop4 \
      thunar mousepad ristretto xfce4-settings adwaita-icon-theme \
      fonts-dejavu-core locales desktop-base \
 && sed -i 's/^# *en_US.UTF-8/en_US.UTF-8/' /etc/locale.gen && locale-gen \
 && apt-get purge -y --auto-remove \
 && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --shell /bin/bash demo
COPY --chown=demo:demo home/ /home/demo/
COPY start.sh /usr/local/bin/start-demo
RUN chmod 755 /usr/local/bin/start-demo

USER demo
ENV LANG=en_US.UTF-8 HOME=/home/demo
EXPOSE 5900
CMD ["start-demo"]
