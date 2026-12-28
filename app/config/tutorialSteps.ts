import { mdiCast, mdiClosedCaptionOutline, mdiDownload, mdiHdmiPort, mdiPlayCircleOutline, mdiTelevision, mdiTextBoxSearchOutline, mdiTranslate } from '@mdi/js';

/** The guide, by locale. Every other language shows the English one */
export const tutorialSteps: Record<string, { icon: string; title: string; body: string }[]> = {
  nl: [
    {
      icon: mdiTranslate,
      title: 'Kies een taal',
      body: 'Selecteer bovenaan de pagina de taal waarin je video\'s wilt bekijken. De catalogus verschilt per taal.',
    },
    {
      icon: mdiPlayCircleOutline,
      title: 'Open een video',
      body: 'Klik op een video die je wilt bekijken om de speler te openen. Bij het tandwiel kies je de beeldkwaliteit.',
    },
    {
      icon: mdiClosedCaptionOutline,
      title: 'Audio en ondertiteling apart',
      body: 'Onder de video kun je de audiotaal en de taal van de ondertiteling los van elkaar instellen. Zo kun je bijvoorbeeld de Broadcasting in het Engels bekijken met Nederlandse ondertiteling. Met de CC-knop zet je de ondertiteling aan of uit. Niet elke video heeft ondertiteling in elke taal.',
    },
    {
      icon: mdiTextBoxSearchOutline,
      title: 'Lees mee in het transcript',
      body: 'Met de transcriptknop open je de volledige tekst naast de video. De tekst scrollt mee, je kunt erin zoeken, en door op een zin te klikken spring je meteen naar dat moment.',
    },
    {
      icon: mdiCast,
      title: 'Cast naar je tv',
      body: 'Heb je een Chromecast? Met de castknop stuur je de video, inclusief ondertiteling, rechtstreeks naar je tv. Dat kan met Chrome op een computer of Android-telefoon, en met Edge op een computer.',
    },
    {
      icon: mdiTelevision,
      title: 'Kijk in de browser van je tv',
      body: 'Open deze site in de browser van je tv. De tv-modus start dan vanzelf, en je bedient alles met de afstandsbediening: de pijltjes, OK en Terug. Een video die je niet afkeek, staat de volgende keer bovenaan. Op een computer open je de tv-modus met de tv-knop bovenaan de pagina.',
    },
    {
      icon: mdiHdmiPort,
      title: 'Kijk via een HDMI-kabel',
      body: 'Sluit je laptop aan op de tv, speel de video af en zet hem op volledig scherm.',
    },
    {
      icon: mdiDownload,
      title: 'Kijk zonder internet',
      body: 'Download de video en de ondertiteling met de downloadknop in de titelbalk. Open de video in het gratis programma VLC, kies daar Ondertitels en Ondertitelbestand toevoegen, en open het gedownloade bestand.',
    },
  ],
  en: [
    {
      icon: mdiTranslate,
      title: 'Choose a language',
      body: 'At the top of the page, choose the language you want to browse videos in. The catalog differs per language.',
    },
    {
      icon: mdiPlayCircleOutline,
      title: 'Open a video',
      body: 'Click on a video you want to watch to open the player. The gear lets you choose the picture quality.',
    },
    {
      icon: mdiClosedCaptionOutline,
      title: 'Audio and subtitles separately',
      body: 'Below the video you can set the audio language and the subtitle language independently. For example, watch the Broadcasting in English with subtitles in your own language. The CC button turns the subtitles on and off. Not every video has subtitles in every language.',
    },
    {
      icon: mdiTextBoxSearchOutline,
      title: 'Read along in the transcript',
      body: 'The transcript button opens the full text next to the video. The text scrolls along, you can search inside it, and clicking on a line jumps straight to that moment.',
    },
    {
      icon: mdiCast,
      title: 'Cast to your TV',
      body: 'Got a Chromecast? The cast button sends the video, subtitles included, straight to your TV. This works with Chrome on a computer or an Android phone, and with Edge on a computer.',
    },
    {
      icon: mdiTelevision,
      title: 'Watch in the browser of your TV',
      body: 'Open this site in the browser of your TV. TV mode then starts by itself, and everything works with the remote: the arrows, OK and Back. A video that you did not finish is at the top the next time. On a computer, the TV button at the top of the page opens TV mode.',
    },
    {
      icon: mdiHdmiPort,
      title: 'Watch with an HDMI cable',
      body: 'Connect your laptop to the TV, play the video and make it full screen.',
    },
    {
      icon: mdiDownload,
      title: 'Watch without internet',
      body: 'Download the video and the subtitles with the download button in the title bar. Open the video in the free program VLC, choose Subtitle and Add Subtitle File there, and open the file you downloaded.',
    },
  ],
};
