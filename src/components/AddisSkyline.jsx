// Entoto hills, the city centre and the elevated light rail.
export default function AddisSkyline() {
  return (
    <svg className="addis-skyline" viewBox="0 0 540 100" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="393" cy="48" r="30" fill="#e4ac58" stroke="none" />
      <path opacity=".4" d="M2 72Q45 63 68 54T107 50Q129 41 172 59T243 58L272 48Q309 39 326 54T377 58Q405 50 430 40T479 41L538 60" />
      <path fill="var(--theme-page)" stroke="none" d="M0 83L120 61L284 72L389 58L460 63L540 79V100H0Z" />
      <path fill="var(--theme-page)"
        d="M2 91H18V82H35V72L49 64L62 72V82H76V59H92V78H106V46L123 41V73H135V61H147V79H160V64Q161 53 174 50Q187 53 188 64V79H204V43H218V69H233V31L244 27V15L256 9V75H268V54L288 48V76H305V65H321V81H337V42L351 34V81H366V71H380V79H418V60H437V76H454V68H466V86H485V77H496V88H520V91H538V98H2Z" />
      <path d="M41 74H54M81 65V75M111 51V69M117 49V69M160 65H188M174 50V40M171 44H177M167 72V79M174 72V79M181 72V79M210 49V67M244 27V70M250 19V70M238 37V70M274 58V69M281 56V69M344 45V70M423 65H432M423 70H432" />
      <path fill="var(--theme-page)" d="M286 80H494L510 85H286Z" />
      <path d="M309 85V98M315 85V98M379 85V98M385 85V98M449 85V98M455 85V98" />
      <g className="addis-train">
        <path fill="var(--theme-page)" d="M356 80L360 72Q361 70 365 70H403Q407 70 409 73L413 80Z" />
        <path d="M365 75H371M376 75H382M387 75H393M398 75H404" />
      </g>
      <path d="M63 32Q68 31 70 36Q73 30 79 30M87 22Q91 21 93 25Q96 20 100 21" />
    </svg>
  );
}
