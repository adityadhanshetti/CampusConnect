package com.campusconnect.security;

import com.campusconnect.enums.AccountStatus;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.User;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.exception.ApiException;
import com.campusconnect.service.AccountService;
import java.util.List;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Secures the WebSocket layer:
 *  - CONNECT must carry a valid Clerk session token
 *  - SUBSCRIBE to a workspace topic is only allowed for members of that workspace
 *  - nobody can subscribe to another user's notification queue (user destinations are resolved by Spring per session)
 */
@Component
public class StompAuthInterceptor implements ChannelInterceptor {

    private final ClerkTokenVerifier verifier;
    private final AccountService accounts;
    private final CollaborationRepository collaborationRepository;

    public StompAuthInterceptor(ClerkTokenVerifier verifier, AccountService accounts,
                                CollaborationRepository collaborationRepository) {
        this.verifier = verifier;
        this.accounts = accounts;
        this.collaborationRepository = collaborationRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        StompCommand command = accessor.getCommand();

        if (StompCommand.CONNECT.equals(command)) {
            String header = accessor.getFirstNativeHeader("Authorization");
            Jwt jwt = header != null && header.startsWith("Bearer ") ? verifier.verify(header.substring(7)) : null;
            User user = null;
            if (jwt != null) {
                try {
                    user = accounts.resolve(jwt);
                } catch (ApiException e) {
                    user = null;
                }
            }
            if (user == null || user.status != AccountStatus.ACTIVE) {
                throw new MessagingException("Unauthorized");
            }
            AuthUser principal = new AuthUser(user.id, user.email, user.fullName, user.role);
            accessor.setUser(new UsernamePasswordAuthenticationToken(principal, null,
                    List.of(new SimpleGrantedAuthority("ROLE_" + user.role.name()))));
            return message;
        }

        if (StompCommand.SUBSCRIBE.equals(command)) {
            String destination = accessor.getDestination();
            if (accessor.getUser() == null || destination == null) {
                throw new MessagingException("Unauthorized");
            }
            if (destination.startsWith("/topic/collab.")) {
                String collabId = destination.substring("/topic/collab.".length());
                Collaboration c = collaborationRepository.findById(collabId).orElse(null);
                if (c == null || !c.memberIds.contains(accessor.getUser().getName())) {
                    throw new MessagingException("Forbidden");
                }
            } else if (!destination.startsWith("/user/queue/")) {
                throw new MessagingException("Forbidden");
            }
        }

        if (StompCommand.SEND.equals(command) && accessor.getUser() == null) {
            throw new MessagingException("Unauthorized");
        }
        return message;
    }
}
