import type { PostBird } from '../../branding.ts';

type ExtraAnimal = Exclude<PostBird, 'swan' | 'owl'>;

type Props = {
  animal: ExtraAnimal;
  portrait?: number;
  className?: string;
};

const palettes: Record<ExtraAnimal, readonly string[]> = {
  eagle:   ['#805438', '#a68457', '#66594b', '#bfa27a'],
  raven:   ['#34434c', '#535364', '#293632', '#506477'],
  dove:    ['#fffaf0', '#d9e2e5', '#ead9bf', '#b5bac7'],
  fox:     ['#c47742', '#ad5540', '#c9a16a', '#818181'],
  rabbit:  ['#c9b49b', '#fffaf0', '#909da5', '#896749'],
  dragon:  ['#719d77', '#9a80b4', '#bd7568', '#6899b5'],
  frog:    ['#83a66b', '#b3b96c', '#679d94', '#8eaa77'],
  axolotl: ['#f6c3d3', '#f6df94', '#ffd9e2', '#f7cfa2'],
};

export function MessengerAnimal({
  animal,
  portrait = 1,
  className,
}: Props) {
  const colors = palettes[animal];
  const body = colors[portrait - 1] ?? colors[0];
  const ink = '#344c42';
  const cream = '#fffaf0';

  const eye = (x: number, y: number) => (
    <circle cx={x} cy={y} r="3.5" fill={ink} stroke="none" />
  );

  return (
    <svg
      className={className}
      viewBox="0 0 240 150"
      aria-hidden="true"
      focusable="false"
      stroke={ink}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="120" cy="135" rx="77" ry="5"
        fill={ink} opacity=".12" stroke="none" />

      {animal === 'eagle' && (
        <>
          <path d="M82 90 Q43 61 39 103
                   Q64 121 105 119Z"
            fill={body} />
          <path d="M69 91 Q95 55 143 63
                   Q127 92 89 106Z"
            fill={body} />
          <ellipse cx="123" cy="95" rx="49" ry="29"
            fill={body} />
          <ellipse cx="139" cy="97" rx="22" ry="17"
            fill={cream} stroke="none" />
          <circle cx="170" cy="60" r="27"
            fill={cream} />
          <path d="M188 54 Q208 58 211 67
                   Q198 74 183 72 Q190 65 188 54Z"
            fill="#c79b53" />
          <path d="M179 42 Q165 28 146 29"
            fill="none" />
          {eye(174, 51)}
          <path d="M109 121 V132 M137 121 V132"
            fill="none" />
          <path d="M102 133 H116 M130 133 H144"
            fill="none" />
          <path d="M59 109 Q42 117 32 109"
            fill="none" />
        </>
      )}

      {animal === 'raven' && (
        <>
          <path d="M84 92 Q49 57 37 93
                   Q49 121 97 121Z"
            fill={body} />
          <path d="M81 91 Q111 49 160 68
                   Q143 86 119 92 Q136 97 145 111
                   Q111 122 84 111Z"
            fill={body} />
          <ellipse cx="124" cy="97" rx="46" ry="28"
            fill={body} />
          <circle cx="165" cy="62" r="25"
            fill={body} />
          <path d="M184 56 L213 62 L185 75Z"
            fill={ink} />
          {eye(171, 53)}
          <path d="M63 111 L35 127 L73 120Z"
            fill={body} />
          <path d="M108 121 V132 M136 121 V132"
            fill="none" />
          <path d="M102 133 H114 M130 133 H142"
            fill="none" />
          <path d="M96 82 Q122 74 145 82"
            fill="none" />
        </>
      )}

      {animal === 'dove' && (
        <>
          <path d="M88 96 Q55 72 52 104
                   Q70 120 102 118Z"
            fill={body} />
          <path d="M85 91 Q110 61 154 75
                   Q140 91 120 96 Q134 102 141 114
                   Q112 120 88 112Z"
            fill={body} />
          <ellipse cx="121" cy="98" rx="47" ry="28"
            fill={body} />
          <ellipse cx="135" cy="98" rx="20" ry="14"
            fill={cream} opacity=".45" stroke="none" />
          <circle cx="165" cy="63" r="24"
            fill={body} />
          <path d="M183 58 Q197 61 202 68
                   Q191 73 178 71 Q185 65 183 58Z"
            fill="#c79b53" />
          {eye(170, 55)}
          <path d="M106 121 V132 M132 121 V132"
            fill="none" />
          <path d="M101 133 H113 M127 133 H139"
            fill="none" />
          <path d="M185 83 Q201 79 212 84"
            fill="none" stroke="#6f8f54" />
          <path d="M205 80 Q201 77 196 80"
            fill="none" stroke="#6f8f54" />
          <path d="M209 85 Q206 81 201 85"
            fill="none" stroke="#6f8f54" />
        </>
      )}

      {animal === 'fox' && (
        <>
          <path d="M93 100 Q34 54 23 103
                   Q31 136 102 130Z" fill={body} />
          <path d="M26 92 Q12 114 44 127 L58 110Z"
            fill={cream} />
          <ellipse cx="128" cy="105" rx="49" ry="27"
            fill={body} />
          <path d="M104 54 L99 14 L138 40
                   L180 14 L175 58Z" fill={body} />
          <path d="M103 52 Q139 25 178 52
                   L188 79 L140 108 L92 79Z"
            fill={body} />
          <path d="M97 76 L140 105 L183 76
                   Q165 91 140 82 Q115 91 97 76Z"
            fill={cream} />
          {eye(120, 65)}
          {eye(161, 65)}
          <ellipse cx="140" cy="88" rx="6" ry="4"
            fill={ink} />
        </>
      )}

      {animal === 'rabbit' && (
        <>
          <circle cx="64" cy="111" r="17" fill={cream} />
          <ellipse cx="110" cy="104" rx="48" ry="31"
            fill={body} />
          <ellipse cx="125" cy="42" rx="13" ry="35"
            transform="rotate(-12 125 42)" fill={body} />
          <ellipse cx="157" cy="39" rx="13" ry="35"
            transform="rotate(12 157 39)" fill={body} />
          <ellipse cx="124" cy="37" rx="6" ry="22"
            fill="#e8b9b9" stroke="none" />
          <ellipse cx="158" cy="35" rx="6" ry="22"
            fill="#e8b9b9" stroke="none" />
          <circle cx="142" cy="76" r="35" fill={body} />
          <ellipse cx="142" cy="94" rx="18" ry="12"
            fill={cream} stroke="none" />
          {eye(127, 73)}
          {eye(157, 73)}
          <path d="M137 87 L147 87 L142 92Z"
            fill="#b77784" />
          <ellipse cx="151" cy="124" rx="26" ry="10"
            fill={body} />
        </>
      )}

      {animal === 'dragon' && (
        <>
          <path d="M97 107 Q39 129 22 88
                   Q61 108 90 88Z" fill={body} />
          <path d="M100 90 L63 20 L111 43
                   L138 24 L137 94Z"
            fill={body} />
          <path d="M100 83 L78 39 L114 61 L130 43"
            fill="none" />
          <ellipse cx="122" cy="103" rx="50" ry="29"
            fill={body} />
          <path d="M139 47 L134 19 L154 37
                   L174 17 L177 48Z" fill="#c7ae73" />
          <ellipse cx="163" cy="66" rx="35" ry="31"
            fill={body} />
          <ellipse cx="190" cy="77" rx="23" ry="16"
            fill={body} />
          {eye(169, 59)}
          <circle cx="201" cy="73" r="2.5"
            fill={ink} />
          <path d="M185 88 Q198 91 209 82"
            fill="none" />
          <ellipse cx="146" cy="126" rx="23" ry="8"
            fill={body} />
        </>
      )}

      {animal === 'frog' && (
        <>
          <ellipse cx="72" cy="112" rx="30" ry="20"
            fill={body} />
          <ellipse cx="168" cy="112" rx="30" ry="20"
            fill={body} />
          <ellipse cx="120" cy="98" rx="49" ry="36"
            fill={body} />
          <circle cx="88" cy="50" r="24" fill={body} />
          <circle cx="152" cy="50" r="24" fill={body} />
          <ellipse cx="120" cy="76" rx="63" ry="38"
            fill={body} />
          <circle cx="88" cy="47" r="13"
            fill={cream} />
          <circle cx="152" cy="47" r="13"
            fill={cream} />
          {eye(90, 47)}
          {eye(150, 47)}
          <path d="M89 83 Q120 106 151 83"
            fill="none" />
          <path d="M85 122 L71 133 M155 122 L169 133"
            fill="none" />
        </>
      )}

      {animal === 'axolotl' && (
        <>
          <path d="M153 102 Q196 70 220 106
                   Q189 105 174 127Z" fill={body} />
          <ellipse cx="136" cy="109" rx="55" ry="25"
            fill={body} />
          <g stroke="#b96983" strokeWidth="8" fill="none">
            <path d="M65 59 L37 28 M61 72 L25 58
                     M64 85 L34 100" />
            <path d="M145 59 L173 28 M149 72 L185 58
                     M146 85 L176 100" />
          </g>
          <ellipse cx="105" cy="77" rx="51" ry="38"
            fill={body} />
          {eye(85, 73)}
          {eye(125, 73)}
          <path d="M94 90 Q105 100 116 90"
            fill="none" />
          <path d="M98 112 L87 129 M151 117 L163 132"
            fill="none" strokeWidth="7" />
        </>
      )}
    </svg>
  );
}
