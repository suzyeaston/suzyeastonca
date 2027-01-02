"""Deterministic, foot-locked performance track for the twelve-month film.

Metres, seconds, Blender world +Z up. Every footfall has a fixed world
position and orientation through stance; camera motion is independent.
This is authored animation, not mocap and not a generated Wan result.
"""
from math import cos, sin, pi, tau, isfinite, sqrt

# Each scene has its own blocking: walk, pause, act, or recover.
# Travel, number of steps, start/end time, gaze yaw, gaze pitch.
BLOCKING = (
    (1.13, 6, .35, 4.5, -.14, .12),  # Approach; look up
    (1.48, 6, .25, 4.65, .15, .02), # Seawall stroll
    (.46, 4, .35, 2.65, -.22, -.08), # Approach instrument; listen
    (1.02, 6, .3, 4.6, -.22, -.05), # Walk away
    (1.65, 8, .2, 4.75, .18, .04), # Travel
    (1.38, 6, .35, 4.6, .20, .06), # Connection
    (.65, 4, .35, 3.3, -.15, -.13), # Carry and settle
    (.48, 4, .3, 2.7, .30, .17), # Game: approach then react
    (.85, 6, .5, 4.7, -.22, -.13), # Quiet remembrance
    (.48, 4, .2, 2.5, .06, .05), # Enter performance stance
    (1.35, 6, .25, 4.65, .16, .02), # Arrive in city
    (.78, 4, .35, 3.65, .12, .14), # Return and celebrate
)
RADIUS=1.02
HALF_WIDTH=.105
ANKLE_Z=.073215
ANGLES=[-.30]
for row in BLOCKING:
    ANGLES.append(ANGLES[-1]+row[0]/RADIUS)

def smooth(x):
    x=max(0.,min(1.,x))
    return x*x*(3-2*x)

def _progress(u):
    # Integrated velocity with a 20% acceleration/deceleration ramp.
    # Unlike smoothstep over a whole shot, cruising speed is nearly constant.
    u=max(0.,min(1.,u))
    ramp=.20
    if u<ramp:return u*u/(2*ramp*(1-ramp))
    if u>1-ramp:return 1-_progress(1-u)
    return (u-ramp/2)/(1-ramp)

def _anchor(month, seconds):
    dist,n,start,end,*_=BLOCKING[month]
    a=ANGLES[month]+dist/RADIUS*_progress((seconds-start)/(end-start))
    return (RADIUS*cos(a), RADIUS*sin(a), a)

def _placement(month, seconds, side):
    x,y,a=_anchor(month,seconds)
    # Body's +Y forward tangent, +X lateral. World yaw = orbital angle.
    return (x+side*HALF_WIDTH*cos(a),y+side*HALF_WIDTH*sin(a),ANKLE_Z,a)

def pose_at(seconds):
    """World-space pose; exact fixed stance footprints and smooth swing arcs."""
    if not isfinite(seconds) or not 0<=seconds<=60:
        raise ValueError('seconds must be in [0,60]')
    month=min(11,int(seconds/5));t=seconds-5*month
    dist,n,start,end,gaze,pitch=BLOCKING[month]
    dt=(end-start)/n
    x,y,a=_anchor(month,t)
    # Step schedule has double support at every landing and no flying phase.
    feet={}
    left_first=month%2==0
    for side in (1,-1):
        foot=_placement(month,0,side)
        swing=0.
        for k in range(n):
            if (side==1)!=((k%2==0)==left_first):continue
            lift=start+k*dt+.10*dt
            land=start+(k+1)*dt-.07*dt
            # Last two steps close the stance; exact continuity at cuts.
            target=_placement(month,end if k>=n-2 else start+(k+1.45)*dt,side)
            if t<lift:break
            if t>=land:
                foot=target;continue
            u=(t-lift)/(land-lift);blend=smooth(u)
            h=(sin(pi*u)**2)*min(.08,.045+.15*dist/n)
            foot=tuple(foot[j]+(target[j]-foot[j])*blend for j in range(4))
            foot=(foot[0],foot[1],foot[2]+h,foot[3])
            swing=u
            break
        feet[side]={'position':foot[:3],'yaw':foot[3],
                    'swing':swing,'pitch':.12*sin(tau*swing) if swing else 0.}
    # The ending is a physically stepped return to the audience, not a
    # camera-facing snap. Once travel settles, each foot takes a small turning
    # step while the other remains planted, then the body comes to rest.
    pivot=0.
    if month==11 and t>end:
        first=end+.045;last=4.91;half=(last-first)/2
        final_yaw=tau*2
        pivot=smooth((t-first)/(last-first))
        yaw=a+(final_yaw-a)*pivot
        for k,side in enumerate((-1,1)):
            lift=first+k*half+.025
            land=first+(k+1)*half-.025
            old=feet[side]
            target=(x+side*HALF_WIDTH*cos(final_yaw),y+side*HALF_WIDTH*sin(final_yaw),ANKLE_Z)
            if t>=land:
                feet[side]={'position':target,'yaw':final_yaw,'swing':0.,'pitch':0.}
            elif t>lift:
                u=(t-lift)/(land-lift);b=smooth(u);h=.043*sin(pi*u)**2
                pos=tuple(old['position'][j]+(target[j]-old['position'][j])*b for j in range(3))
                feet[side]={'position':(pos[0],pos[1],pos[2]+h),
                            'yaw':old['yaw']+(final_yaw-old['yaw'])*b,'swing':u,
                            'pitch':.07*sin(tau*u)}
        a=yaw
    active=smooth((t-start)/.4)*smooth((end-t)/.4)
    phase=(t-start)/dt*pi + (0 if left_first else pi)
    stride=sin(phase)*active
    # Weight goes toward supporting hip, with small vertical rise at midstance.
    support=.023*cos(phase)*active
    pelvis=(x+support*cos(a),y+support*sin(a),-.019-.016*active+.008*cos(2*phase)*active)
    look=smooth(t/.65)*smooth((5-t)/.7)
    return {'pelvis':pelvis,'heading':a,'feet':feet,'walk':active,
            'stride':stride,'pelvis_roll':.038*cos(phase)*active,
            'counter_twist':.09*stride,'head_yaw':gaze*look+.17*sin(pi*pivot),
            'head_pitch':pitch*look,'acting':look*(1-.72*active),
            'month':month+1}
