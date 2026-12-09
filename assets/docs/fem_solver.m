%% 2D Truss + Frame FEM solver (general)
% Edit only the INPUT DATA block, then run.
clear; clc; close all;

%% ===================== INPUT DATA (edit this block) =====================
% Nodes: [x y]   (row number = node number)
nodes = [0 0;      % 1
         4 0;      % 2
         8 0;      % 3
         0 4;      % 4
         4 4];     % 5

% Elements: [node1 node2 type EA EI]
%   type 1 = frame (axial + bending), type 2 = truss (axial only, EI ignored)
elems = [1 2 2 4E8 0;   % 1
         2 3 2 4E8 0;   % 2
         1 5 2 4E8 0;       % 3
         2 5 2 4E8 0;       % 4
         5 3 2 4E8 0;       % 5
         4 5 1 4E8 1E7;       % 6
         1 4 2 4E8 0];      % 7

% Supports: [node fixX fixY fixRot alpha_deg]
%   1 = restrained, 0 = free.
%   fixX / fixY act along axes rotated alpha_deg CCW from global x.
%   Fixed:           [n 1 1 1 0]
%   Pin:             [n 1 1 0 0]
%   Horizontal roll: [n 0 1 0 0]
%   Inclined roller on an incline of angle a: [n 0 1 0 a]
%     (slides along the incline, blocked normal to it)
supports = [1 1 1 1 0;
            3 0 1 0 90];

% Nodal loads: [node Fx Fy Mz]   (Mz positive counterclockwise)
loads = [4 0  -140 -40;
         5 0 -180 40];
%% =================== END OF INPUT DATA ==================================

nn = size(nodes,1);  ne = size(elems,1);

%% DOF numbering: frame nodes get 3 DOFs (u,v,rot); truss-only nodes get 2
hasRot = false(nn,1);
for e = 1:ne
    if elems(e,3) == 1, hasRot(elems(e,1:2)) = true; end
end
nd    = 2 + hasRot;                 % DOFs per node
first = cumsum([1; nd(1:end-1)]);   % first DOF index of each node
ndof  = sum(nd);

dofNode = zeros(ndof,1);  dofType = zeros(ndof,1);
for i = 1:nn
    for j = 1:nd(i)
        dofNode(first(i)+j-1) = i;  dofType(first(i)+j-1) = j;
    end
end

%% Assemble global stiffness matrix
K = zeros(ndof);  F = zeros(ndof,1);
kc = cell(ne,1);  Tc = cell(ne,1);  dc = cell(ne,1);   % saved for post-processing

for e = 1:ne
    n1 = elems(e,1);  n2 = elems(e,2);  type = elems(e,3);
    EA = elems(e,4);  EI = elems(e,5);
    dx = nodes(n2,1)-nodes(n1,1);  dy = nodes(n2,2)-nodes(n1,2);
    L = hypot(dx,dy);  c = dx/L;  s = dy/L;

    if type == 1       % ---- frame: 6x6
        k = [ EA/L      0           0        -EA/L      0           0;
              0      12*EI/L^3   6*EI/L^2     0     -12*EI/L^3   6*EI/L^2;
              0       6*EI/L^2   4*EI/L       0      -6*EI/L^2   2*EI/L;
             -EA/L      0           0         EA/L      0           0;
              0     -12*EI/L^3  -6*EI/L^2     0      12*EI/L^3  -6*EI/L^2;
              0       6*EI/L^2   2*EI/L       0      -6*EI/L^2   4*EI/L ];
        R = [c s 0; -s c 0; 0 0 1];
        T = blkdiag(R,R);
        dofs = [first(n1)+(0:2), first(n2)+(0:2)];
    else               % ---- truss: 2x2 local, 2x4 transformation
        k = EA/L*[1 -1; -1 1];
        T = [c s 0 0; 0 0 c s];
        dofs = [first(n1)+(0:1), first(n2)+(0:1)];
    end

    K(dofs,dofs) = K(dofs,dofs) + T'*k*T;
    kc{e} = k;  Tc{e} = T;  dc{e} = dofs;
end

%% Load vector
for i = 1:size(loads,1)
    n = loads(i,1);
    F(first(n))   = F(first(n))   + loads(i,2);
    F(first(n)+1) = F(first(n)+1) + loads(i,3);
    if hasRot(n), F(first(n)+2) = F(first(n)+2) + loads(i,4); end
end

%% Supports (inclined supports handled by rotating that node's u,v)
Tg = eye(ndof);  fixed = false(ndof,1);
for i = 1:size(supports,1)
    n = supports(i,1);  a = deg2rad(supports(i,5));  d0 = first(n);
    Tg(d0:d0+1, d0:d0+1) = [cos(a) sin(a); -sin(a) cos(a)];
    fixed(d0)   = fixed(d0)   | supports(i,2) == 1;
    fixed(d0+1) = fixed(d0+1) | supports(i,3) == 1;
    if hasRot(n), fixed(d0+2) = fixed(d0+2) | supports(i,4) == 1; end
end

Kt = Tg*K*Tg';  Ft = Tg*F;
free = ~fixed;
if rcond(Kt(free,free)) < 1e-12
    warning('Structure looks unstable: check supports and element connectivity.');
end
dt = zeros(ndof,1);
dt(free) = Kt(free,free) \ Ft(free);
Rt = Kt*dt - Ft;           % reactions (in support axes at inclined supports)
d  = Tg'*dt;               % displacements in global axes

%% Output: displacements
fprintf('\n=== NODAL DISPLACEMENTS (global axes) ===\n');
for i = 1:nn
    if hasRot(i)
        fprintf('Node %d:  u = %12.6e  v = %12.6e  rot = %12.6e\n', i, d(first(i)), d(first(i)+1), d(first(i)+2));
    else
        fprintf('Node %d:  u = %12.6e  v = %12.6e\n', i, d(first(i)), d(first(i)+1));
    end
end

%% Output: reactions
fprintf('\n=== SUPPORT REACTIONS (along support axes) ===\n');
rn = {'Rx','Ry','M'};
for q = find(fixed)'
    fprintf('Node %d:  %s = %12.4f\n', dofNode(q), rn{dofType(q)}, Rt(q));
end

%% Output: member forces
fprintf('\n=== MEMBER FORCES (local axes, forces on the element ends) ===\n');
for e = 1:ne
    f = kc{e} * Tc{e} * d(dc{e});
    if elems(e,3) == 1
        fprintf('Element %d (frame): N1=%10.4f V1=%10.4f M1=%10.4f | N2=%10.4f V2=%10.4f M2=%10.4f\n', e, f);
    else
        N = f(2);   % positive = tension
        if N >= 0, st = 'tension'; else, st = 'compression'; end
        fprintf('Element %d (truss): N = %10.4f (%s)\n', e, N, st);
    end
end

%% Plot
span = max(max(nodes) - min(nodes));
tr   = abs(d(dofType <= 2));
if max(tr) > 0, scale = 0.1*span/max(tr); else, scale = 1; end

figure; hold on; axis equal; grid on;
h0 = []; h1 = []; h2 = [];
for e = 1:ne
    n1 = elems(e,1);  n2 = elems(e,2);
    dx = nodes(n2,1)-nodes(n1,1);  dy = nodes(n2,2)-nodes(n1,2);
    L = hypot(dx,dy);  c = dx/L;  s = dy/L;
    de = d(dc{e});

    h0 = plot(nodes([n1 n2],1), nodes([n1 n2],2), '--', 'Color', [0.6 0.6 0.6], 'LineWidth', 1);

    if elems(e,3) == 1     % frame: cubic (Hermite) deformed shape
        dl = Tc{e}*de;  xi = linspace(0,1,21)';
        u = (1-xi)*dl(1) + xi*dl(4);
        v = (1-3*xi.^2+2*xi.^3)*dl(2) + L*(xi-2*xi.^2+xi.^3)*dl(3) ...
          + (3*xi.^2-2*xi.^3)*dl(5)   + L*(-xi.^2+xi.^3)*dl(6);
        X = nodes(n1,1) + xi*dx + scale*(c*u - s*v);
        Y = nodes(n1,2) + xi*dy + scale*(s*u + c*v);
        h1 = plot(X, Y, 'b-', 'LineWidth', 2.5);
    else                   % truss: straight line
        X = nodes([n1 n2],1) + scale*de([1 3]);
        Y = nodes([n1 n2],2) + scale*de([2 4]);
        h2 = plot(X, Y, 'r-', 'LineWidth', 2);
    end
    mid = mean(nodes([n1 n2],:));
    text(mid(1), mid(2), sprintf(' (%d)', e), 'Color', [0.2 0.5 0.2]);
end

for i = 1:nn
    plot(nodes(i,1), nodes(i,2), 'ko', 'MarkerFaceColor', 'k');
    text(nodes(i,1), nodes(i,2), sprintf('  %d', i), 'FontWeight', 'bold');
end
for i = 1:size(supports,1)      % supports
    n = supports(i,1);
    plot(nodes(n,1), nodes(n,2), 'g^', 'MarkerSize', 12, 'LineWidth', 1.5);
end
for i = 1:size(loads,1)         % loads as arrows ending at the node
    n = loads(i,1);  fv = loads(i,2:3);
    if norm(fv) > 0
        a = 0.15*span*fv/norm(fv);
        quiver(nodes(n,1)-a(1), nodes(n,2)-a(2), a(1), a(2), 0, 'm', 'LineWidth', 1.5, 'MaxHeadSize', 1);
    end
end

xlabel('x'); ylabel('y');
title(sprintf('Gray dashed = undeformed, solid = deformed (scale x%.1f)', scale));
hh = [h0 h1 h2];  nm = {'Undeformed','Frame (deformed)','Truss (deformed)'};
keep = [true ~isempty(h1) ~isempty(h2)];
legend(hh, nm(keep), 'Location', 'best');
