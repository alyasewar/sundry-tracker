import { DEFAULT_CONFIG, calculateShadowInfo } from "../../utils/sceneModel";
import { calculateShadowLength } from "../../utils/sunCalculations";
import "./SceneView.css";

export default function SceneView({
  config = DEFAULT_CONFIG,
  sunPosition,
  windSpeed = 1,
}) {
  const shadow = calculateShadowInfo(config.obstacles, sunPosition);
  const night = sunPosition.altitude <= 0;
  const lowSun = sunPosition.altitude < 20;
  const sunX =
    410 + Math.sin(((sunPosition.azimuth - 180) * Math.PI) / 180) * 260;
  const sunY = 178 - Math.sin((sunPosition.altitude * Math.PI) / 180) * 118;
  const shadowShift =
    Math.sin(((sunPosition.azimuth - 180) * Math.PI) / 180) * -130;
  return (
    <div className={`scene-view ${night ? "night" : ""}`}>
      <div className="scene-caption">
        <span>YOUR LITTLE TERRACE</span>
        <span>25° N · solar time</span>
      </div>
      <svg
        className="terrace-scene"
        viewBox="0 0 820 530"
        role="img"
        aria-label={`Illustrated clothesline ${night ? "at night" : shadow.inShadow ? `in shade from ${shadow.blockingObstacle}` : "in direct sunlight"}. Sun elevation ${Math.round(sunPosition.altitude)} degrees.`}
      >
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop
              stopColor={night ? "#243948" : lowSun ? "#efddc1" : "#dbe9e6"}
            />
            <stop offset="1" stopColor={night ? "#547079" : "#f8f5e8"} />
          </linearGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={night ? "#7b8c85" : "#e7ddc3"} />
            <stop offset="1" stopColor={night ? "#596e69" : "#d2c5a8"} />
          </linearGradient>
          <linearGradient id="white-cloth" x2="1" y2="0">
            <stop stopColor="#d9dfd3" />
            <stop offset=".3" stopColor="#fffef1" />
            <stop offset=".75" stopColor="#f3efdf" />
            <stop offset="1" stopColor="#d0d3c5" />
          </linearGradient>
          <linearGradient id="blue-cloth" x2="1" y2="0">
            <stop stopColor="#779caa" />
            <stop offset=".4" stopColor="#acc8cc" />
            <stop offset="1" stopColor="#6c929f" />
          </linearGradient>
          <linearGradient id="wall" x2="1" y2="0">
            <stop stopColor="#e7dbc2" />
            <stop offset="1" stopColor="#c8b79c" />
          </linearGradient>
          <filter id="soft">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <rect width="820" height="530" fill="url(#sky)" />
        <path
          d="M65 194 Q410 -75 755 194"
          fill="none"
          stroke={night ? "#8ca19d" : "#b3c8c0"}
          strokeWidth="1"
          strokeDasharray="4 7"
        />
        {!night && (
          <g transform={`translate(${sunX} ${sunY})`}>
            <circle r="46" fill="#efc755" opacity=".12" />
            <circle r="30" fill="#efc755" opacity=".16" />
            <circle r="21" fill="#f9ce57" />
            <circle cx="-6" cy="-7" r="5" fill="#fff0b2" opacity=".5" />
          </g>
        )}
        {night && (
          <g fill="#f4edcc">
            <circle cx="628" cy="74" r="20" />
            <circle cx="637" cy="67" r="20" fill="#2d4550" />
            <circle cx="234" cy="81" r="1.5" />
            <circle cx="476" cy="40" r="1.5" />
            <circle cx="711" cy="128" r="1.5" />
          </g>
        )}
        <g fill={night ? "#68857f" : "#b3c5b6"} opacity=".6">
          <path d="M0 278V211h54v-26h25v48h42v-55h64v33h56v-22h39v73h35v-44h49v62Z" />
          <path d="M550 269v-42h48v-39h24v26h54v-38h53v34h46v-25h45v104Z" />
        </g>
        <g fill={night ? "#57766f" : "#a5bbad"} opacity=".55">
          <path d="M0 291v-51h78v24h47v-40h49v46h49v-36h41v60ZM569 287v-35h36v15h51v-39h62v35h34v-24h68v55Z" />
        </g>
        <path
          d="m126 279 283-129 286 153-283 167Z"
          fill="#a59c82"
          opacity=".14"
          transform="translate(0 36)"
          filter="url(#soft)"
        />
        <path d="m117 278 292-123 303 150-292 165Z" fill="url(#floor)" />
        <path d="m117 278 303 167v25L117 302Z" fill="#b9a889" />
        <path d="m420 445 292-140v25L420 470Z" fill="#aa9678" />
        <g stroke={night ? "#8c9b8c" : "#c6b998"} opacity=".7" strokeWidth="1">
          <path d="m176 253 304 162m-244-187 304 161m-244-186 304 158m-244-183 304 155M178 312l289-127M239 345l290-130M300 379l290-134M360 412l293-137" />
        </g>
        <path d="m117 278 292-123v18L133 288Z" fill="#ece5d4" />
        <path d="m409 155 303 150-16 9-287-141Z" fill="#d4c6aa" />
        <path
          d="m117 278 16 10v31l-16-8ZM133 288l276-115v26L133 319Z"
          fill="url(#wall)"
        />
        {config.obstacles.map((obstacle, i) => {
          const west = obstacle.direction >= 225 && obstacle.direction <= 315;
          const x = west ? 145 + i * 18 : 570 - i * 48;
          const y = west ? 262 : 235;
          const height = Math.min(145, 25 + obstacle.height * 12);
          const width = Math.min(115, 30 + obstacle.width * 6);
          const reach = night
            ? 0
            : Math.min(
                155,
                calculateShadowLength(obstacle.height, sunPosition.altitude) *
                  13,
              );
          return (
            <g key={obstacle.id}>
              <path
                d={`M${x} ${y}l${width} 25 ${shadowShift * 0.4} ${reach} -${width} -25Z`}
                fill="#5b6958"
                opacity=".14"
              />
              <path
                d={`M${x} ${y}v-${height}l${width} 23v${height}Z`}
                fill={obstacle.color}
                opacity=".88"
              />
              <path
                d={`M${x + width} ${y + 23}l24-11v-${height}l-24 11Z`}
                fill={obstacle.color}
              />
              <path
                d={`M${x} ${y - height}l24-11 ${width} 23-24 11Z`}
                fill="#e3d7bc"
              />
              {obstacle.height > 4 && (
                <g fill="#eff0d9" opacity=".7">
                  <path
                    d={`M${x + 12} ${y - height + 26}l18 4v20l-18-4ZM${x + 43} ${y - height + 33}l18 4v20l-18-4ZM${x + 12} ${y - height + 68}l18 4v20l-18-4ZM${x + 43} ${y - height + 75}l18 4v20l-18-4Z`}
                  />
                </g>
              )}
            </g>
          );
        })}
        <g
          opacity={night ? ".1" : ".22"}
          fill="#627568"
          transform={`translate(${shadowShift} 32) skewX(-20)`}
        >
          <path d="m288 281 215 73-12 9-217-77Z" />
          <path d="m304 275 21 7 1 53-23-8Z" />
          <path d="m361 293 56 20-4 49-54-19Z" />
          <path d="m449 326 24 9-3 42-24-8Z" />
        </g>
        <g stroke="#7b8373" strokeWidth="5" strokeLinecap="round">
          <path d="M280 356V232m232 189V284" />
          <path d="m263 356 17-7 18 17m196 55 18-7 18 17" />
        </g>
        <path
          d="M280 236Q396 283 512 288"
          stroke="#727f6b"
          fill="none"
          strokeWidth="2"
        />
        <g
          className={windSpeed > 0 ? "cloth-sway" : ""}
          style={{ animationDuration: `${5 - windSpeed}s` }}
        >
          <path
            d="m302 244-18 12 9 17 13-5-3 57q26 11 51 13l3-58 12 10 10-14-19-24-14-4q-2 17-22-6Z"
            fill="url(#white-cloth)"
            stroke="#d4d2bc"
            strokeWidth=".8"
          />
          <path
            d="m324 241q8 15 22 6"
            fill="none"
            stroke="#c1c7b8"
            strokeWidth="2"
          />
          <path d="m315 280-3 41m33-34-3 44" stroke="#c7cdbc" opacity=".5" />
          <path
            d="m382 269 54 13-3 71q-28-4-55-14Z"
            fill="url(#blue-cloth)"
            stroke="#7797a0"
            strokeWidth=".8"
          />
          <path
            d="m390 274-3 67m10-64-3 67m31-60-3 67"
            stroke="#d5e4dd"
            strokeWidth="1.3"
            opacity=".6"
          />
          <path
            d="m457 286 31 5-1 28-5 40-13-3 3-39-5-1-3 40-14-4 5-41Z"
            fill="#d4aa77"
            stroke="#b18f62"
            strokeWidth=".8"
          />
          <path d="m458 291 27 5m-17 6-1 12" stroke="#a8875e" fill="none" />
        </g>
        <g fill="#b09862">
          <rect
            x="310"
            y="242"
            width="4"
            height="12"
            rx="1"
            transform="rotate(15 310 242)"
          />
          <rect
            x="352"
            y="255"
            width="4"
            height="12"
            rx="1"
            transform="rotate(15 352 255)"
          />
          <rect x="385" y="269" width="4" height="12" rx="1" />
          <rect x="430" y="280" width="4" height="12" rx="1" />
          <rect x="459" y="282" width="4" height="12" rx="1" />
          <rect x="485" y="287" width="4" height="12" rx="1" />
        </g>
        <g transform="translate(596 309)">
          <ellipse cy="32" rx="29" ry="9" fill="#7d7c63" opacity=".2" />
          <path d="M-18 0h36l-4 30q-14 9-28 0Z" fill="#b07956" />
          <ellipse rx="18" ry="6" fill="#cd956e" />
          <ellipse rx="14" ry="4" fill="#756a46" />
          <path
            d="M0 0v-50m0 35-15-20m15 6 16-22"
            stroke="#697758"
            strokeWidth="3"
          />
          <g fill="#78885e">
            <ellipse
              cx="-16"
              cy="-36"
              rx="10"
              ry="20"
              transform="rotate(-40 -16 -36)"
            />
            <ellipse
              cx="15"
              cy="-47"
              rx="9"
              ry="19"
              transform="rotate(35 15 -47)"
            />
            <ellipse cx="0" cy="-57" rx="8" ry="19" />
          </g>
        </g>
        <g transform="translate(226 326)">
          <ellipse cy="11" rx="22" ry="7" fill="#7d7c63" opacity=".15" />
          <path d="m-18-5 3 18q15 6 30 0l3-18Z" fill="#b99061" />
          <ellipse cy="-5" rx="18" ry="6" fill="#d6b485" />
          <path d="m-12-8 16-5 9 5-16 6Z" fill="#f4f1df" />
          <path d="m-8-12 12-4 9 4-12 4Z" fill="#93b2b0" />
        </g>
        {shadow.inShadow && !night && (
          <path
            d="m248 256 290 96-56 58-270-88Z"
            fill="#416259"
            opacity=".09"
          />
        )}
      </svg>
      <div className="scene-bottom">
        <div className="scene-status">
          <span className={`status-dot ${shadow.inShadow ? "shade" : ""}`} />
          {night
            ? "After sunset"
            : shadow.inShadow
              ? `In shade · ${shadow.blockingObstacle}`
              : "In direct sunlight"}
        </div>
        <span>
          {Math.round(sunPosition.altitude)}° elevation{" "}
          <span className="scene-divider">/</span>{" "}
          {Math.round(sunPosition.azimuth)}° azimuth
        </span>
      </div>
    </div>
  );
}
