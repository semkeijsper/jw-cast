/** For `touchcancel`: when the phone takes a touch over, Vuetify and Plyr wait for the end of a drag that never comes */
export function endTouch(event: TouchEvent) {
  event.target?.dispatchEvent(new TouchEvent('touchend', { changedTouches: [...event.changedTouches] }));
}
