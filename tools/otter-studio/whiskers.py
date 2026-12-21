"""Tapered vibrissae with shallow roots inside the whisker pads."""
import numpy as np
def whiskers():
    vertices,faces=[],[]
    for side in [-1,1]:
        for row in range(5):
            start=len(vertices)
            for i,t in enumerate(np.linspace(0,1,9)):
                a=1497+4*row-(75-10*row)*t**1.45
                b=side*(45-1.5*row+(93-7*row)*t)
                c=490-3*row+(20-6*row)*t-(22+10*row)*t*t
                for j in range(4):
                    theta=j*np.pi/2
                    radius=.94*(1-.91*t)
                    vertices.append((a+np.cos(theta)*radius,b,c+np.sin(theta)*radius))
                    if i:
                        k=start+i*4+j
                        l=start+i*4+(j+1)%4
                        faces.extend([(k-4,k,l),(l,l-4,k-4)])
            faces.extend([(start,start+1,start+2),(start,start+2,start+3),
                          (start+32,start+34,start+33),(start+32,start+35,start+34)])
            if side<0:
                faces[-68:]=[f[::-1] for f in faces[-68:]]
    return np.array(vertices),np.array(faces)
