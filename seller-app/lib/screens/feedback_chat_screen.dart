import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import '../api_config.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';

class FeedbackChatScreen extends StatefulWidget {
  final String feedbackId;
  final String customerName;
  final String initialFeedback;
  final String reply;
  final String time;

  const FeedbackChatScreen({
    super.key,
    required this.feedbackId,
    required this.customerName,
    required this.initialFeedback,
    required this.reply,
    required this.time,
  });

  @override
  State<FeedbackChatScreen> createState() => _FeedbackChatScreenState();
}

class _FeedbackChatScreenState extends State<FeedbackChatScreen> {
  final TextEditingController _messageController = TextEditingController();
  final List<Map<String, dynamic>> _messages = [];
  bool _isSending = false;

  @override
  void initState() {
    super.initState();
    _messages.add({
      'isSeller': false,
      'text': widget.initialFeedback,
      'time': widget.time,
    });
    if (widget.reply.isNotEmpty) {
      _messages.add({
        'isSeller': true,
        'text': widget.reply,
        'time': 'Saved reply',
      });
    }
  }

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _sendMessage() async {
    if (_messageController.text.trim().isEmpty || _isSending) return;

    final replyText = _messageController.text.trim();
    setState(() => _isSending = true);

    try {
      final response = await http.put(
        Uri.parse('${ApiConfig.baseUrl}/api/feedback/${widget.feedbackId}/reply'),
        headers: SellerAuthService.authHeaders(json: true),
        body: jsonEncode({'reply': replyText}),
      );

      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _messages.add({
              'isSeller': true,
              'text': replyText,
              'time': 'Just now',
            });
          });
          _messageController.clear();
          Navigator.pop(context, true);
        }
      } else {
        throw Exception('Failed to send reply');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error replying: $e'), backgroundColor: AppColors.danger),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSending = false);
      }
    }
  }

  Future<void> _deleteFeedback() async {
    try {
      final response = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/feedback/${widget.feedbackId}'),
        headers: SellerAuthService.authHeaders(),
      );
      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (response.statusCode == 200 && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Feedback deleted')),
        );
        Navigator.pop(context, true);
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not delete feedback'), backgroundColor: AppColors.danger),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error deleting feedback: $e'), backgroundColor: AppColors.danger),
        );
      }
    }
  }

  void _confirmDelete() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete feedback', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: Text(
          'Delete feedback from ${widget.customerName} permanently?',
          style: const TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              _deleteFeedback();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.danger,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final initials = widget.customerName.length >= 2
        ? widget.customerName.substring(0, 2).toUpperCase()
        : (widget.customerName.isNotEmpty ? widget.customerName.toUpperCase() : 'C');

    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: AppColors.gold.withValues(alpha: 0.45)),
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: AppColors.gold),
          onPressed: () => Navigator.pop(context),
        ),
        titleSpacing: 0,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.border),
              ),
              alignment: Alignment.center,
              child: Text(
                initials,
                style: const TextStyle(
                  color: AppColors.gold,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                widget.customerName,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: AppColors.goldBright,
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                ),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: _confirmDelete,
            icon: const Icon(Icons.delete_outline_rounded, color: AppColors.danger, size: 21),
            tooltip: 'Delete feedback',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length,
              itemBuilder: (context, index) {
                final message = _messages[index];
                return _buildMessageBubble(
                  message['text'],
                  message['time'],
                  message['isSeller'],
                );
              },
            ),
          ),
          _buildMessageInput(),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(String text, String time, bool isSeller) {
    return Align(
      alignment: isSeller ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.78,
        ),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        decoration: BoxDecoration(
          color: isSeller ? const Color(0xFF1A2F5A) : AppColors.surface,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(14),
            topRight: const Radius.circular(14),
            bottomLeft: isSeller ? const Radius.circular(14) : const Radius.circular(4),
            bottomRight: isSeller ? const Radius.circular(4) : const Radius.circular(14),
          ),
          border: Border.all(
            color: isSeller ? AppColors.gold.withValues(alpha: 0.65) : AppColors.border,
          ),
        ),
        child: Column(
          crossAxisAlignment: isSeller ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            Text(
              text,
              style: const TextStyle(
                color: AppColors.ink,
                fontSize: 14,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              time,
              style: TextStyle(
                color: isSeller ? AppColors.goldMuted : AppColors.inkMuted,
                fontSize: 10,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageInput() {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
      decoration: const BoxDecoration(
        color: AppColors.navyHeader,
        border: Border(top: BorderSide(color: AppColors.border)),
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: _messageController,
                maxLines: null,
                style: const TextStyle(fontSize: 14, color: AppColors.ink),
                decoration: AppTheme.inputDecoration(
                  hintText: 'Write a reply...',
                  contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                ),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              width: 44,
              height: 44,
              child: ElevatedButton(
                onPressed: _isSending ? null : _sendMessage,
                style: AppTheme.goldButtonStyle(padding: EdgeInsets.zero),
                child: _isSending
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(color: AppColors.onGold, strokeWidth: 2),
                      )
                    : const Icon(Icons.send_rounded, size: 18),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
