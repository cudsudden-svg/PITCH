export default function AwardGlassDefs() {
  return (
    <svg className="award-glass-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="award-glass-refraction">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".018 .035"
            numOctaves="2"
            seed="12"
            result="ripple"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="ripple"
            scale="2.5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}
