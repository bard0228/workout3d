import React, { useEffect, useState } from 'react';
import type { MonsterPose } from '../types';

interface MonsterStageProps {
  pose: MonsterPose;
  recommendedCategory: string;
  onEnterPicker: () => void;
}

export const MonsterStage: React.FC<MonsterStageProps> = ({ pose, recommendedCategory, onEnterPicker }) => {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    let t1: number;
    let t2: number;
    const schedule = () => {
      t1 = window.setTimeout(() => {
        setBlinking(true);
        t2 = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 140);
      }, 2600 + Math.random() * 2600);
    };
    schedule();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <>
      <div className="monster-stage" id="monster-stage" data-pose={pose}>
        <button type="button" className="speech-bubble" onClick={onEnterPicker}>
          今日推薦練 {recommendedCategory}~
        </button>
        <button
          type="button"
          className="monster-btn"
          id="monster-trigger"
          aria-label="點擊怪獸進入選擇動作頁面"
          onClick={onEnterPicker}
        >
          <div className="monster-lift">
            <div className="monster-flip-card">
              {/* FRONT FACE */}
              <div className="monster-face monster-face-front">
                <svg className={`monster-svg ${blinking ? 'is-blinking' : ''}`} viewBox="0 -26 412 188" preserveAspectRatio="none">
                  <g className="monster-body-group">
                    <path className="monster-horn-l" d="M72 48 C42 36, 40 14, 62 6 C66 20, 76 28, 94 34 Z" fill="#608caf" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                    <path className="monster-horn-r" d="M340 48 C370 36, 372 14, 350 6 C346 20, 336 28, 318 34 Z" fill="#608caf" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                    <path className="monster-main-outline" d="M -6 166 L -6 112 L 4 84 L -4 86 L 14 58 L 6 58 C 22 40, 48 30, 82 25 C 112 22, 148 21, 184 20 L 174 8 L 198 18 L 206 3 L 216 18 L 238 9 L 228 20 C 264 21, 300 22, 330 25 C 364 30, 390 40, 406 58 L 398 58 L 416 86 L 408 84 L 418 112 L 418 166 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4.2" strokeLinejoin="round" />
                    <path d="M46 92 L46 118" stroke="#2f7d67" strokeWidth="3" strokeLinecap="round" />
                    <path d="M366 92 L366 118" stroke="#2f7d67" strokeWidth="3" strokeLinecap="round" />
                    <path d="M126 35 Q148 27 168 33" fill="none" stroke="#1d2430" strokeWidth="3.4" strokeLinecap="round" />
                    <path d="M244 33 Q264 27 286 35" fill="none" stroke="#1d2430" strokeWidth="3.4" strokeLinecap="round" />
                    <circle cx="152" cy="58" r="22" fill="#f7f7f0" stroke="#1d2430" strokeWidth="3.8" />
                    <circle cx="260" cy="58" r="22" fill="#f7f7f0" stroke="#1d2430" strokeWidth="3.8" />
                    <g className="monster-pupils">
                      <circle className="pupil-dot" cx="152" cy="58" r="11" fill="#1d2430" />
                      <circle cx="147" cy="54" r="3.4" fill="#ffffff" />
                      <circle className="pupil-dot" cx="260" cy="58" r="11" fill="#1d2430" />
                      <circle cx="255" cy="54" r="3.4" fill="#ffffff" />
                    </g>
                    <rect className="eyelid" x="129" y="35" width="46" height="46" rx="22" fill="#67c5aa" stroke="#1d2430" strokeWidth="3.6" />
                    <rect className="eyelid" x="237" y="35" width="46" height="46" rx="22" fill="#67c5aa" stroke="#1d2430" strokeWidth="3.6" />
                    <g className="monster-mouth-normal">
                      <path d="M142 84 Q206 94 270 84 C264 108, 238 112, 206 112 C174 112, 148 108, 142 84 Z" fill="#243b67" stroke="#1d2430" strokeWidth="3.8" strokeLinejoin="round" />
                      <path d="M174 87 L190 88 L188 99 Q181 102 175 98 Z" fill="#f7f7f0" stroke="#1d2430" strokeWidth="2.5" strokeLinejoin="round" />
                      <path d="M222 88 L238 87 L237 98 Q231 102 224 99 Z" fill="#f7f7f0" stroke="#1d2430" strokeWidth="2.5" strokeLinejoin="round" />
                    </g>
                    <line className="monster-mouth-flat" x1="142" y1="95" x2="270" y2="95" stroke="#1d2430" strokeWidth="5.2" strokeLinecap="round" />
                    <g className="monster-chest-detail">
                      <path d="M56 118 C52 148, 86 156, 198 152 C202 142, 202 126, 198 116" fill="#52b69a" stroke="#1d2430" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M356 118 C360 148, 326 156, 214 152 C210 142, 210 126, 214 116" fill="#52b69a" stroke="#1d2430" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M206 118 L206 156" stroke="#1d2430" strokeWidth="3.6" strokeLinecap="round" />
                      <path d="M84 139 Q136 146 184 139" fill="none" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
                      <path d="M328 139 Q276 146 228 139" fill="none" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
                    </g>
                  </g>
                </svg>
              </div>
              {/* BACK FACE */}
              <div className="monster-face monster-face-back">
                <svg className="monster-svg" viewBox="0 -26 412 188" preserveAspectRatio="none">
                  <g className="monster-body-group">
                    <path d="M72 48 C42 36, 40 14, 62 6 C66 20, 76 28, 94 34 Z" fill="#608caf" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                    <path d="M340 48 C370 36, 372 14, 350 6 C346 20, 336 28, 318 34 Z" fill="#608caf" stroke="#1d2430" strokeWidth="4" strokeLinejoin="round" />
                    <path d="M -6 166 L -6 112 L 4 84 L -4 86 L 14 58 L 6 58 C 28 32, 86 22, 184 20 L 174 8 L 198 18 L 206 3 L 216 18 L 238 9 L 228 20 C 326 22, 384 32, 406 58 L 398 58 L 416 86 L 408 84 L 418 112 L 418 166 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4.2" strokeLinejoin="round" />
                    <path d="M148 48 Q206 34 264 48" fill="none" stroke="#1d2430" strokeWidth="3.4" strokeLinecap="round" />
                    <path d="M98 70 C118 56, 168 58, 194 82 C178 104, 134 106, 108 92 Z" fill="#52b69a" stroke="#1d2430" strokeWidth="3.6" strokeLinejoin="round" />
                    <path d="M314 70 C294 56, 244 58, 218 82 C234 104, 278 106, 304 92 Z" fill="#52b69a" stroke="#1d2430" strokeWidth="3.6" strokeLinejoin="round" />
                    <path d="M84 98 C98 124, 146 144, 196 148" fill="none" stroke="#1d2430" strokeWidth="4" strokeLinecap="round" />
                    <path d="M328 98 C314 124, 266 144, 216 148" fill="none" stroke="#1d2430" strokeWidth="4" strokeLinecap="round" />
                    <path d="M120 112 Q154 124 188 126" fill="none" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
                    <path d="M292 112 Q258 124 224 126" fill="none" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
                    <path d="M206 54 L206 154" stroke="#1d2430" strokeWidth="3.8" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* ARMS OVERLAY (4 fingers, smooth layered fur notches, flush to screen edge) */}
      <div className={`monster-arms-overlay ${pose === 'arms' ? 'is-active' : ''}`} aria-hidden="true">
        <div className="monster-arm-wrap monster-arm-left">
          <svg className="arm-wave-l" width="196" height="184" viewBox="0 0 196 184" fill="none" style={{ overflow: 'visible' }}>
            <path d="M -68 74 C -20 72, 16 70, 38 66 L 32 72 C 48 69, 58 67, 66 64 C 76 42, 92 22, 108 26 C 122 30, 114 54, 108 66 C 124 40, 144 18, 160 28 C 172 36, 152 66, 138 78 C 160 60, 182 54, 188 70 C 194 84, 166 96, 142 102 C 164 100, 182 112, 176 126 C 168 140, 142 130, 118 126 C 102 134, 84 138, 64 138 L 44 142 L 48 135 C 28 138, 18 140, 10 142 L 14 135 C -12 137, -42 139, -68 140 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4.4" strokeLinejoin="round" />
            <path d="M24 98 L54 96" stroke="#286e5a" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M36 116 L60 114" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
            <path d="M88 92 Q100 106 94 118" fill="none" stroke="#286e5a" strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        </div>
        <div className="monster-arm-wrap monster-arm-right">
          <svg className="arm-wave-r" width="196" height="184" viewBox="0 0 196 184" fill="none" style={{ overflow: 'visible' }}>
            <g transform="translate(196,0) scale(-1,1)">
              <path d="M -68 74 C -20 72, 16 70, 38 66 L 32 72 C 48 69, 58 67, 66 64 C 76 42, 92 22, 108 26 C 122 30, 114 54, 108 66 C 124 40, 144 18, 160 28 C 172 36, 152 66, 138 78 C 160 60, 182 54, 188 70 C 194 84, 166 96, 142 102 C 164 100, 182 112, 176 126 C 168 140, 142 130, 118 126 C 102 134, 84 138, 64 138 L 44 142 L 48 135 C 28 138, 18 140, 10 142 L 14 135 C -12 137, -42 139, -68 140 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4.4" strokeLinejoin="round" />
              <path d="M24 98 L54 96" stroke="#286e5a" strokeWidth="3.4" strokeLinecap="round" />
              <path d="M36 116 L60 114" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
              <path d="M88 92 Q100 106 94 118" fill="none" stroke="#286e5a" strokeWidth="3.2" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      </div>

      {/* LEGS OVERLAY (4 sculpted toes, smooth layered fur notches, flush top bleed with zero gap) */}
      <div className={`monster-legs-overlay ${pose === 'legs' ? 'is-active' : ''}`} aria-hidden="true">
        <div className="monster-legs-drop">
          <svg className="legs-dangle" width="100%" height="205" viewBox="0 0 412 205" preserveAspectRatio="xMidYMin meet" fill="none" style={{ overflow: 'visible', display: 'block' }}>
            <path d="M 96 -60 L 316 -60 L 316 -10 C 322 14, 326 32, 328 48 L 319 47 C 322 60, 322 72, 318 84 L 310 82 C 308 100, 305 116, 302 130 C 310 144, 314 166, 304 172 C 296 177, 290 166, 286 154 C 288 170, 284 184, 274 184 C 264 184, 262 170, 262 158 C 260 172, 254 184, 244 182 C 235 180, 234 166, 236 154 C 230 164, 220 172, 214 164 C 208 156, 216 140, 224 128 C 223 108, 222 90, 220 74 C 212 70, 200 70, 192 74 C 190 90, 189 108, 188 128 C 196 140, 204 156, 198 164 C 192 172, 182 164, 176 154 C 178 166, 177 180, 168 182 C 158 184, 152 172, 150 158 C 150 170, 148 184, 138 184 C 128 184, 124 170, 126 154 C 122 166, 116 177, 108 172 C 98 166, 102 144, 110 130 C 107 116, 104 100, 102 82 L 94 84 C 90 72, 90 60, 93 47 L 84 48 C 86 32, 90 14, 96 -10 Z" fill="#67c5aa" stroke="#1d2430" strokeWidth="4.2" strokeLinejoin="round" />
            <path d="M126 48 Q152 70 178 58" fill="none" stroke="#286e5a" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M286 48 Q260 70 234 58" fill="none" stroke="#286e5a" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M144 92 L148 122" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
            <path d="M268 92 L264 122" stroke="#286e5a" strokeWidth="3" strokeLinecap="round" />
            <path d="M132 140 Q152 146 172 140" fill="none" stroke="#286e5a" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M240 140 Q260 146 280 140" fill="none" stroke="#286e5a" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </>
  );
};
